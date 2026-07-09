import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { getFlameTexture } from "./fxTextures";
import { removeFireWisp, requestSkillVfx, type FireWispSpawn } from "../worldStore";
import { vfxCatalogById, vfxProfileForCatalogEntry } from "@workspace/game-content";

const WISP_COUNT = 3;
const WISP_PARTS = 18;
const TMP = new THREE.Vector3();

function hashRandom(seed: number): number {
  const x = Math.sin(seed * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function FireWispMesh({ spawn }: { spawn: FireWispSpawn }) {
  const points = useRef<THREE.Points>(null);
  const light = useRef<THREE.PointLight>(null);
  const elapsed = useRef(0);
  const done = useRef(false);

  const primary = useMemo(() => new THREE.Color(spawn.color), [spawn.color]);
  const secondary = useMemo(
    () => new THREE.Color(spawn.secondaryColor),
    [spawn.secondaryColor],
  );
  const tex = useMemo(() => getFlameTexture(), []);

  const total = WISP_COUNT * WISP_PARTS;
  const { positions, colors, wisps, motes } = useMemo(() => {
    const positions = new Float32Array(total * 3);
    const colors = new Float32Array(total * 3);
    const wisps = Array.from({ length: WISP_COUNT }, (_, i) => ({
      base: (i / WISP_COUNT) * Math.PI * 2,
      pos: new THREE.Vector3(),
      state: "orbit" as "orbit" | "fly" | "dead",
      launchAt: 0.9 + i * 0.4,
    }));
    const motes = Array.from({ length: total }, (_, i) => ({
      a: hashRandom(i + 1) * Math.PI * 2,
      r: 0.05 + hashRandom(i + 5) * 0.16,
      sp: 2 + hashRandom(i + 9) * 3,
      ph: hashRandom(i + 13),
    }));
    return { positions, colors, wisps, motes };
  }, [total]);

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  }, [positions, colors]);

  useFrame((_, delta) => {
    if (done.current) return;
    const dt = Math.min(delta, 0.05);
    elapsed.current += dt;
    const e = elapsed.current;
    const origin = spawn.origin;
    const target = spawn.target;
    const orbitR = 0.85;
    let alive = 0;

    if (light.current) {
      light.current.position.set(origin.x, origin.y + 0.35, origin.z);
    }

    for (let wi = 0; wi < WISP_COUNT; wi++) {
      const w = wisps[wi];
      if (w.state === "orbit") {
        const ang = w.base + e * 2.4;
        w.pos.set(
          origin.x + Math.cos(ang) * orbitR,
          origin.y + 0.9 + Math.sin(e * 3 + w.base) * 0.18,
          origin.z + Math.sin(ang) * orbitR,
        );
        if (e >= w.launchAt) w.state = "fly";
      } else if (w.state === "fly") {
        TMP.copy(target).sub(w.pos);
        const dist = TMP.length();
        if (dist > 1e-4) TMP.divideScalar(dist);
        else TMP.set(0, 0, 1);
        if (dist <= 0.55) {
          w.state = "dead";
          const entry = vfxCatalogById("fire_wisp");
          if (entry) {
            requestSkillVfx(
              vfxProfileForCatalogEntry(entry),
              w.pos.clone(),
              TMP.clone(),
            );
          }
        } else {
          w.pos.addScaledVector(TMP, Math.min(dist, 13 * dt));
        }
      }

      const dead = w.state === "dead";
      if (!dead) alive++;
      for (let pj = 0; pj < WISP_PARTS; pj++) {
        const idx = wi * WISP_PARTS + pj;
        const o = motes[idx];
        if (dead) {
          colors[idx * 3] = 0;
          colors[idx * 3 + 1] = 0;
          colors[idx * 3 + 2] = 0;
          positions[idx * 3] = w.pos.x;
          positions[idx * 3 + 1] = w.pos.y;
          positions[idx * 3 + 2] = w.pos.z;
          continue;
        }
        const a = o.a + e * o.sp;
        positions[idx * 3] = w.pos.x + Math.cos(a) * o.r;
        positions[idx * 3 + 1] =
          w.pos.y + Math.sin(a * 1.3) * o.r + Math.sin(e * 4 + o.ph * 6) * 0.04;
        positions[idx * 3 + 2] = w.pos.z + Math.sin(a) * o.r;
        const c = primary.clone().lerp(secondary, o.ph);
        colors[idx * 3] = c.r;
        colors[idx * 3 + 1] = c.g;
        colors[idx * 3 + 2] = c.b;
      }
    }

    if (points.current) {
      points.current.geometry.attributes.position.needsUpdate = true;
      points.current.geometry.attributes.color.needsUpdate = true;
    }
    if (light.current) light.current.intensity = 4 * (alive / WISP_COUNT);

    if (alive === 0 && e > 2.5) {
      done.current = true;
      removeFireWisp(spawn.id);
    }
  });

  return (
    <group>
      <points ref={points} geometry={geo} frustumCulled={false}>
        <pointsMaterial
          map={tex}
          size={0.14}
          sizeAttenuation
          transparent
          depthWrite={false}
          vertexColors
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <pointLight ref={light} color={primary} intensity={0} distance={6} />
    </group>
  );
}

export function FireWisps({ spawns }: { spawns: FireWispSpawn[] }) {
  return (
    <>
      {spawns.map((s) => (
        <FireWispMesh key={s.id} spawn={s} />
      ))}
    </>
  );
}