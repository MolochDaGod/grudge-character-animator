import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerPos } from "./worldStore";
import type { SkyPreset, WeatherKind } from "./skybox";

// Drives the full /world atmosphere from a single preset: a gradient sky dome,
// scene fog, the three lights, and a lightweight weather particle layer. Purely
// cosmetic — nothing here adds colliders or touches physics. Swapping the preset
// re-renders only this subtree; the per-frame work is a single typed-array update.

// --- Gradient sky dome -------------------------------------------------------
// A large inverted sphere whose vertical gradient is baked into VERTEX COLORS on
// a plain MeshBasicMaterial — deliberately NOT a raw GLSL ShaderMaterial, which
// the WebGPU renderer (the world's preferred backend) rejects as "not
// compatible". Built-in materials work on both WebGPU and the WebGL fallback.
// `fog:false` keeps the dome crisp behind fog-faded geometry; it sits behind
// everything via renderOrder.
function SkyDome({ top, bottom }: { top: string; bottom: string }) {
  const geom = useMemo(() => new THREE.SphereGeometry(300, 24, 16), []);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexColors: true,
        fog: false,
        toneMapped: false,
      }),
    [],
  );

  // Bake / re-bake the gradient into the color attribute when the preset changes.
  useEffect(() => {
    const posAttr = geom.getAttribute("position") as THREE.BufferAttribute;
    const n = posAttr.count;
    let colorAttr = geom.getAttribute("color") as THREE.BufferAttribute | undefined;
    if (!colorAttr) {
      colorAttr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
      geom.setAttribute("color", colorAttr);
    }
    const t = new THREE.Color(top);
    const b = new THREE.Color(bottom);
    const c = new THREE.Color();
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(posAttr, i).normalize();
      const h = Math.min(1, Math.max(0, v.y * 0.5 + 0.5));
      c.copy(b).lerp(t, Math.pow(h, 0.8));
      colorAttr.setXYZ(i, c.r, c.g, c.b);
    }
    colorAttr.needsUpdate = true;
  }, [geom, top, bottom]);

  useEffect(
    () => () => {
      geom.dispose();
      mat.dispose();
    },
    [geom, mat],
  );

  return <mesh geometry={geom} material={mat} renderOrder={-1} frustumCulled={false} />;
}

// --- Weather particles -------------------------------------------------------
const HALF = 20; // particle box half-extent in X/Z (follows the player)
const BOX_H = 26; // particle box height in Y

const MAX_BY_KIND: Record<Exclude<WeatherKind, "none">, number> = {
  rain: 1400,
  snow: 900,
  ash: 650,
  sparkle: 480,
};

function Weather({
  kind,
  density,
  color,
}: {
  kind: WeatherKind;
  density: number;
  color: string;
}) {
  const ref = useRef<THREE.Points>(null);

  const data = useMemo(() => {
    if (kind === "none" || density <= 0) return null;
    const count = Math.max(1, Math.round(MAX_BY_KIND[kind] * density));
    const pos = new Float32Array(count * 3);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * HALF;
      pos[i * 3 + 1] = Math.random() * BOX_H;
      pos[i * 3 + 2] = (Math.random() * 2 - 1) * HALF;
      phase[i] = Math.random() * Math.PI * 2;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geom, pos, phase, count };
  }, [kind, density]);

  const mat = useMemo(() => {
    if (kind === "none") return null;
    const additive = kind === "ash" || kind === "sparkle";
    return new THREE.PointsMaterial({
      color: new THREE.Color(color),
      size:
        kind === "snow" ? 0.16 : kind === "sparkle" ? 0.18 : kind === "ash" ? 0.14 : 0.07,
      transparent: true,
      opacity: kind === "rain" ? 0.55 : 0.85,
      depthWrite: false,
      sizeAttenuation: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: false,
    });
  }, [kind, color]);

  useEffect(() => () => data?.geom.dispose(), [data]);
  useEffect(() => () => mat?.dispose(), [mat]);

  useFrame((_, delta) => {
    if (!data || !ref.current) return;
    const dt = Math.min(delta, 0.05);
    const { pos, phase, count } = data;
    // Positive speed falls, negative rises (ash embers / sparkle motes drift up).
    const speed = kind === "rain" ? 22 : kind === "snow" ? 3.2 : kind === "ash" ? -2.2 : -1.2;
    const drift = kind === "snow" ? 1.2 : kind === "ash" ? 0.5 : kind === "sparkle" ? 0.5 : 0;
    const t = performance.now() * 0.001;
    for (let i = 0; i < count; i++) {
      let y = pos[i * 3 + 1] - speed * dt;
      let x = pos[i * 3] + Math.sin(t + phase[i]) * drift * dt;
      if (speed > 0 && y < 0) {
        y += BOX_H;
        x = (Math.random() * 2 - 1) * HALF;
        pos[i * 3 + 2] = (Math.random() * 2 - 1) * HALF;
      } else if (speed < 0 && y > BOX_H) {
        y -= BOX_H;
      }
      if (x > HALF) x -= 2 * HALF;
      else if (x < -HALF) x += 2 * HALF;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
    }
    data.geom.attributes.position.needsUpdate = true;
    // Keep the box centered on the player so weather never runs out.
    ref.current.position.set(playerPos.x, 0, playerPos.z);
  });

  if (!data || !mat) return null;
  return <points ref={ref} geometry={data.geom} material={mat} frustumCulled={false} />;
}

// --- Full atmosphere ---------------------------------------------------------
export function Atmosphere({ preset }: { preset: SkyPreset }) {
  return (
    <>
      <color attach="background" args={[preset.bottomColor]} />
      <fog attach="fog" args={[preset.fogColor, preset.fogNear, preset.fogFar]} />

      <hemisphereLight args={[preset.hemiSky, preset.hemiGround, preset.hemiIntensity]} />
      <ambientLight intensity={preset.ambientIntensity} />
      <directionalLight
        position={preset.sunPos}
        color={preset.sunColor}
        intensity={preset.sunIntensity}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-near={1}
        shadow-camera-far={60}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />

      <SkyDome top={preset.topColor} bottom={preset.bottomColor} />
      <Weather kind={preset.weather} density={preset.weatherDensity} color={preset.weatherColor} />
    </>
  );
}
