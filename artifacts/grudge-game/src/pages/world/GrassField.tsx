import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { playerPos } from "./worldStore";
import type { SkyPreset } from "./skybox";

// ── Interactive grass field (Y-up R3F port) ──────────────────────────────────
//
// Instanced grass blades with wind sway + player-push, replacing the flat dark
// placeholder ground plane in /world. Ported from the supplied three.js sample
// (discourse.threejs.org/t/interactive-grass…), which is authored Z-up with a
// custom render loop; this port is Y-up, lit/coloured to fit the dark-fantasy
// scene, and fades into the scene fog so blades dissolve into the background
// instead of popping at the field edge.
//
// PURELY VISUAL: the grass lives outside the Rapier <Physics> tree and adds no
// colliders — the fixed floor + kit colliders (and therefore all collision) are
// unchanged. Player interaction reads the `playerPos` singleton GameCharacter
// writes each frame (single player; multiplayer grass sync is out of scope).
//
// Tuned for a "compressed" look: short, dense blades over a bounded disc that
// covers the playable area out to the fog. WebGL is GPU-only verifiable in the
// sandbox; this typechecks headlessly but the visual needs a real GPU browser.

// Compressed-lawn tuning: short, dense, bounded to the fogged playable area.
const BLADE_COUNT = 240_000;
const GRASS_RADIUS = 60;
const GRASS_HEIGHT = 0.55;
const GRASS_WIDTH = 0.08;

// Scene fog match (WorldScene: "#15131d", near 22, far 60) so grass fades to bg.
const FOG_COLOR = new THREE.Color("#15131d");
const FOG_NEAR = 22;
const FOG_FAR = 60;

// Sun matched to the scene's directional light direction (moody, low-key).
const SUN_DIR = new THREE.Vector3(8, 14, 6).normalize();

const vertexShader = /* glsl */ `
uniform vec2 grassSize;       // x = width, y = height
uniform float time;
uniform vec3 uPlayerPos;      // single-player push origin (world)
uniform float playerInteractionRadius;
uniform float playerInteractionStrength;
uniform vec3 sunDirection;

varying float vGrassHeight;
varying vec3 vWorldPosition;
varying vec3 vNormal;
varying vec3 vGrassColor;

float hash(float n) { return fract(sin(n) * 43758.5453); }
float hash(vec2 p) { return hash(p.x + p.y * 57.0); }
float noise(vec2 p){
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
mat3 rotateY(float a){
    float c = cos(a); float s = sin(a);
    return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
}

void main() {
    vec3 localPos = position;
    float id = float(gl_InstanceID);

    // Per-blade height/width variation (height runs along +Y here, not +Z).
    float heightVariation = mix(0.7, 1.3, hash(id * 3.0));
    localPos.y *= heightVariation;
    vGrassHeight = localPos.y / grassSize.y;

    float bladeTaper = mix(0.4, 1.0, 1.0 - vGrassHeight * vGrassHeight);
    float widthVariation = mix(0.8, 1.5, hash(id * 5.0));
    localPos.x *= bladeTaper * widthVariation;

    // Lean + random spin about the vertical (Y) axis.
    float leanAngle = (hash(id * 1.0) - 0.5) * 0.25 * 0.8 + 0.2;
    float leanFactor = pow(1.0 - vGrassHeight, 1.2);
    localPos.x += leanFactor * grassSize.y * tan(leanAngle);
    float spin = (hash(id * 7.0) - 0.5) * 0.5 * 3.14159;
    localPos = rotateY(spin) * localPos;

    // World position (mesh sits at origin, but keep modelMatrix for correctness).
    vec4 worldPos = modelMatrix * instanceMatrix * vec4(localPos, 1.0);

    // Single-player push: shove blades away in the horizontal (XZ) plane, fading
    // with distance and with the vertical gap to the player's feet.
    vec2 toBlade = worldPos.xz - uPlayerPos.xz;
    float d = length(toBlade);
    if (d <= playerInteractionRadius) {
        float inf = pow(1.0 - smoothstep(0.0, playerInteractionRadius, d), 1.5);
        float heightFade = smoothstep(0.4, 1.6, abs(uPlayerPos.y - worldPos.y));
        inf *= (1.0 - heightFade);
        vec2 dir = d > 1e-4 ? normalize(toBlade) : vec2(0.0);
        worldPos.xz += dir * inf * playerInteractionStrength * vGrassHeight * grassSize.y;
    }

    // Wind: global drift + multi-scale noise + per-blade variation, swayed in XZ.
    float t = time * 0.6;
    float driftAngle = sin(t * 0.07) * 1.2;
    vec2 baseWind = vec2(cos(driftAngle), sin(driftAngle));
    float largeNoise = noise(worldPos.xz * 0.05 + t * 0.05);
    float smallNoise = noise(worldPos.xz * 1.2 + t * 0.6);
    float windNoise = mix(largeNoise, smallNoise, 0.3);
    float bladeFactor = hash(id) * 0.5 + 0.75;
    float bladeAngleOffset = (hash(id * 13.0) - 0.5) * 0.5;
    vec2 windDir = normalize(baseWind + vec2(cos(bladeAngleOffset), sin(bladeAngleOffset)) * 0.25);
    float swayFactor = 0.3 + 0.7 * vGrassHeight;
    worldPos.xz += windDir * windNoise * swayFactor * bladeFactor;

    vWorldPosition = worldPos.xyz;
    vNormal = vec3(0.0, 1.0, 0.0);

    // Per-blade colour: base→tip blend with hue noise (dark-green palette).
    float bladeSeed = id * 12.9898;
    float baseNoise = hash(vec2(bladeSeed, 0.0));
    float tipNoise = hash(vec2(bladeSeed, 1.0));
    vec3 b1 = vec3(0.16, 0.32, 0.09) + (baseNoise - 0.5) * 0.06;
    vec3 b2 = vec3(0.20, 0.37, 0.12) + (baseNoise - 0.5) * 0.06;
    vec3 t1 = vec3(0.26, 0.44, 0.10) + (tipNoise - 0.5) * 0.06;
    vec3 t2 = vec3(0.30, 0.49, 0.14) + (tipNoise - 0.5) * 0.06;
    float heightPercent = clamp(localPos.y / grassSize.y, 0.0, 1.0);
    float blend = clamp(pow(heightPercent, 1.35) + noise(worldPos.xz * 1.3 + bladeSeed) * 0.05, 0.0, 1.0);
    vec3 grassColor = mix(
        mix(b1, b2, noise(worldPos.xz * 0.3 + bladeSeed)),
        mix(t1, t2, noise(worldPos.xz * 0.35 + bladeSeed)),
        blend
    );
    grassColor *= mix(0.95, 1.05, noise(worldPos.xz * 0.4 + 50.0));
    float sunFactor = max(0.0, dot(vNormal, normalize(sunDirection)));
    grassColor *= (0.7 + 0.3 * sunFactor);
    vGrassColor = grassColor;

    gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 sunDirection;
uniform vec3 sunColor;
uniform float sunIntensity;
uniform vec3 ambientLight;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;

varying float vGrassHeight;
varying vec3 vWorldPosition;
varying vec3 vNormal;
varying vec3 vGrassColor;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPosition);
    vec3 L = normalize(sunDirection);

    float NdotL = max(dot(N, L), 0.0);
    float diffuse = NdotL * sunIntensity * 0.25;
    float SSS = pow(max(dot(N, -L), 0.0), 2.0) * 0.6;
    float rim = pow(1.0 - abs(dot(V, N)), 2.0) * 0.3;

    vec3 lightTerm = ambientLight * 0.8 + sunColor * (diffuse + SSS * 0.4 + rim * 0.2);
    vec3 litColor = vGrassColor * lightTerm;

    // Subtle height hue shift + per-pixel jitter for richness.
    float heightShift = vGrassHeight * 0.08;
    litColor.r = clamp(litColor.r + heightShift, 0.0, 1.0);
    litColor.g = clamp(litColor.g + heightShift * 0.5, 0.0, 1.0);
    float jitter = noise(vWorldPosition.xz * 0.5);
    litColor *= mix(0.85, 1.15, jitter);

    // Fade into the scene fog so the field edge dissolves into the dark background.
    float fogDist = length(vWorldPosition - cameraPosition);
    float fogFactor = smoothstep(uFogNear, uFogFar, fogDist);
    litColor = mix(litColor, uFogColor, fogFactor);

    gl_FragColor = vec4(litColor, 1.0);
}
`;

export function GrassField({ sky }: { sky: SkyPreset }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  // This field uses a raw GLSL ShaderMaterial. Only the CLASSIC WebGLRenderer can
  // compile that — the WebGPURenderer runs everything through its node pipeline
  // (even when it internally falls back to a WebGL *backend*), and a raw GLSL
  // material throws there ("THREE.NodeBuilder: Material ShaderMaterial is not
  // compatible."), which blanks the WHOLE /world canvas. So gate on a positive
  // allow-list: render grass ONLY on the classic WebGLRenderer. The grass is
  // purely visual, so any other renderer just skips it and the scene still draws.
  // Follows the user's renderer-mode toggle (WebGL mode → classic renderer).
  const gl = useThree((s) => s.gl) as unknown as { isWebGLRenderer?: boolean };
  const canRawGlsl = Boolean(gl?.isWebGLRenderer);

  // A single tapered blade standing along +Y, rooted at y=0.
  const geometry = useMemo(() => {
    const widthSegments = 1;
    const heightSegments = 3;
    const g = new THREE.PlaneGeometry(GRASS_WIDTH, GRASS_HEIGHT, widthSegments, heightSegments);
    // Quadratic taper toward the tip (rows run bottom→top along local Y).
    const pos = g.attributes.position.array as Float32Array;
    const perRow = widthSegments + 1;
    const rows = heightSegments + 1;
    for (let row = 0; row < rows; row++) {
      const hp = row / heightSegments;
      const widthScale = 1.0 - hp * hp * 0.8;
      for (let col = 0; col < perRow; col++) {
        pos[(row * perRow + col) * 3] *= widthScale;
      }
    }
    g.attributes.position.needsUpdate = true;
    g.translate(0, GRASS_HEIGHT / 2, 0); // lift so the base sits on the ground
    return g;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          time: { value: 0 },
          grassSize: { value: new THREE.Vector2(GRASS_WIDTH, GRASS_HEIGHT) },
          uPlayerPos: { value: new THREE.Vector3(1e6, 1e6, 1e6) },
          playerInteractionRadius: { value: 2.6 },
          playerInteractionStrength: { value: 0.6 },
          sunDirection: { value: SUN_DIR.clone() },
          sunColor: { value: new THREE.Color(0.85, 0.86, 0.72) },
          sunIntensity: { value: 1.0 },
          ambientLight: { value: new THREE.Color(0.2, 0.18, 0.26) },
          uFogColor: { value: FOG_COLOR.clone() },
          uFogNear: { value: FOG_NEAR },
          uFogFar: { value: FOG_FAR },
        },
        side: THREE.DoubleSide,
        fog: false,
      }),
    [],
  );

  // Scatter blades across a disc (sqrt for even areal density) once on mount.
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < BLADE_COUNT; i++) {
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.sqrt(Math.random()) * GRASS_RADIUS;
      dummy.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  // Keep grass fog + lighting coherent with the active sky preset. WorldScene's
  // scene fog/lights are now preset-driven, so without this the field would keep
  // fading into the old hardcoded purple fog under e.g. the Day or Paradise sky.
  useEffect(() => {
    const u = material.uniforms;
    (u.uFogColor.value as THREE.Color).set(sky.fogColor);
    u.uFogNear.value = sky.fogNear;
    u.uFogFar.value = sky.fogFar;
    (u.sunDirection.value as THREE.Vector3)
      .set(sky.sunPos[0], sky.sunPos[1], sky.sunPos[2])
      .normalize();
    (u.sunColor.value as THREE.Color).set(sky.sunColor);
    u.sunIntensity.value = sky.sunIntensity;
    (u.ambientLight.value as THREE.Color)
      .set(sky.hemiSky)
      .lerp(new THREE.Color(sky.hemiGround), 0.5)
      .multiplyScalar(0.35 + sky.ambientIntensity * 0.5);
  }, [material, sky]);

  useFrame((state) => {
    const u = material.uniforms;
    u.time.value = state.clock.elapsedTime;
    (u.uPlayerPos.value as THREE.Vector3).copy(playerPos);
  });

  // Only the classic WebGLRenderer can compile the raw GLSL above; skip the blades
  // on any other renderer (the rest of the scene renders fine). All hooks ran
  // above, so this conditional is hooks-safe.
  if (!canRawGlsl) return null;

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, BLADE_COUNT]}
      frustumCulled={false}
    />
  );
}
