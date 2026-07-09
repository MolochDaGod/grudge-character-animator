import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { getFlameTexture } from "./fxTextures";

// A self-contained particle fire built from two THREE.Points layers (an opaque
// flame body + an additive glow) sharing one position/color buffer. Ported from
// the vfx-sandbox; uses only built-in materials so it renders the same under the
// /world WebGPU/WebGL renderers (no raw GLSL).

export interface FireParams {
  innerColor: string;
  outerColor: string;
  count: number;
  size: number;
  height: number;
  rise: number;
  radius: number;
  turbulence: number;
}

interface P {
  angle: number;
  baseR: number;
  speed: number;
  life: number;
  age: number;
  seed: number;
}

export function FireAura({
  params,
  active = true,
}: {
  params: FireParams;
  /** When false, skip per-frame buffer work (a hidden slot). */
  active?: boolean;
}) {
  const pRef = useRef(params);
  pRef.current = params;
  const core = useRef<THREE.Points>(null);
  const glow = useRef<THREE.Points>(null);
  const count = params.count;

  const { positions, colors, parts } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const parts: P[] = [];
    for (let i = 0; i < count; i++) {
      parts.push({
        angle: Math.random() * Math.PI * 2,
        baseR: 0.2 + Math.random() * 0.8,
        speed: 0.6 + Math.random() * 0.8,
        life: 0.8 + Math.random() * 0.9,
        age: Math.random() * 1.6,
        seed: Math.random() * 100,
      });
    }
    return { positions, colors, parts };
  }, [count]);

  const inner = useMemo(() => new THREE.Color(), []);
  const outer = useMemo(() => new THREE.Color(), []);
  const tmp = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    if (!active) return;
    if (!core.current || !glow.current) return;
    const p = pRef.current;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    inner.set(p.innerColor);
    outer.set(p.outerColor);

    for (let i = 0; i < count; i++) {
      const pt = parts[i];
      pt.age += dt * pt.speed * p.rise;
      if (pt.age > pt.life) pt.age -= pt.life;
      const frac = pt.age / pt.life;

      const taper = 1 - frac * 0.7;
      const wobble = Math.sin(t * 3 + pt.seed) * p.turbulence * 0.18 * frac;
      const r = pt.baseR * p.radius * taper + wobble;
      const x = Math.cos(pt.angle) * r;
      const z = Math.sin(pt.angle) * r;
      const y = frac * p.height;

      positions[i * 3] = x + Math.sin(t * 4 + pt.seed) * 0.04 * frac;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z + Math.cos(t * 4 + pt.seed) * 0.04 * frac;

      tmp.copy(inner).lerp(outer, Math.min(1, frac * 1.3));
      const fade = (1 - frac) * 1.6;
      colors[i * 3] = tmp.r * fade;
      colors[i * 3 + 1] = tmp.g * fade;
      colors[i * 3 + 2] = tmp.b * fade;
    }

    // Both layers share the same position/color buffers, so flag both.
    for (const pts of [core.current, glow.current]) {
      const geo = pts.geometry;
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    }
    (core.current.material as THREE.PointsMaterial).size = p.size * 0.92;
    (glow.current.material as THREE.PointsMaterial).size = p.size * 1.5;
  });

  const tex = getFlameTexture();

  const coreGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [positions, colors]);

  const glowGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [positions, colors]);

  return (
    <>
      <points ref={core} geometry={coreGeo} renderOrder={1}>
        <pointsMaterial
          map={tex}
          size={params.size * 0.92}
          sizeAttenuation
          transparent
          opacity={0.92}
          depthWrite={false}
          vertexColors
          toneMapped={false}
          blending={THREE.NormalBlending}
        />
      </points>
      <points ref={glow} geometry={glowGeo} renderOrder={2}>
        <pointsMaterial
          map={tex}
          size={params.size * 1.5}
          sizeAttenuation
          transparent
          depthWrite={false}
          vertexColors
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}
