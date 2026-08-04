/**
 * Foundry cinema post-processing — bloom + vignette + filmic tone.
 * Uses three.js EffectComposer (examples/jsm). Graceful no-op if import fails.
 */
import * as THREE from "three";

export interface CinemaPostHandle {
  render: (dt: number) => void;
  setSize: (w: number, h: number) => void;
  dispose: () => void;
  /** 0..1 intro flash / transition wash */
  setTransition: (u: number) => void;
}

export async function createCinemaPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  w: number,
  h: number,
): Promise<CinemaPostHandle | null> {
  try {
    const { EffectComposer } = await import(
      "three/examples/jsm/postprocessing/EffectComposer.js"
    );
    const { RenderPass } = await import(
      "three/examples/jsm/postprocessing/RenderPass.js"
    );
    const { UnrealBloomPass } = await import(
      "three/examples/jsm/postprocessing/UnrealBloomPass.js"
    );
    const { ShaderPass } = await import(
      "three/examples/jsm/postprocessing/ShaderPass.js"
    );
    const { OutputPass } = await import(
      "three/examples/jsm/postprocessing/OutputPass.js"
    );

    const composer = new EffectComposer(renderer);
    composer.setSize(w, h);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    composer.addPass(new RenderPass(scene, camera));

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      0.28, // soft lantern bloom — not heavy gold chrome
      0.5, // radius
      0.88, // threshold
    );
    composer.addPass(bloom);

    // Light vignette + color grade — avoid heavy black shadow wash
    const vignette = {
      uniforms: {
        tDiffuse: { value: null as THREE.Texture | null },
        uDarkness: { value: 0.22 },
        uOffset: { value: 1.12 },
        uWarm: { value: 0.05 },
        uTransition: { value: 0.35 }, // soft open, not full blackout
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform float uDarkness;
        uniform float uOffset;
        uniform float uWarm;
        uniform float uTransition;
        varying vec2 vUv;
        void main() {
          vec4 c = texture2D(tDiffuse, vUv);
          // warm grade
          c.rgb = mix(c.rgb, c.rgb * vec3(1.08, 1.02, 0.92), uWarm);
          // vignette
          vec2 uv = (vUv - 0.5) * vec2(uOffset);
          float v = smoothstep(0.85, 0.25, dot(uv, uv));
          c.rgb *= mix(1.0 - uDarkness, 1.0, v);
          // scene open transition (black → image)
          c.rgb *= (1.0 - uTransition);
          gl_FragColor = c;
        }
      `,
    };
    const vigPass = new ShaderPass(vignette);
    composer.addPass(vigPass);
    composer.addPass(new OutputPass());

    return {
      render() {
        composer.render();
      },
      setSize(nw, nh) {
        composer.setSize(nw, nh);
        bloom.resolution.set(nw, nh);
      },
      dispose() {
        try {
          composer.passes.forEach((p) => {
            const anyP = p as { dispose?: () => void };
            anyP.dispose?.();
          });
        } catch {
          /* ignore */
        }
        try {
          composer.dispose();
        } catch {
          /* ignore */
        }
      },
      setTransition(u: number) {
        vigPass.uniforms.uTransition.value = THREE.MathUtils.clamp(u, 0, 1);
      },
    };
  } catch (e) {
    console.warn("[cinemaPost] postprocessing unavailable", e);
    return null;
  }
}
