import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { getFlameTexture } from "./fxTextures";
import { GlbModel } from "./GlbModel";
import { VFX_URLS } from "./vfxCatalog";
import { removeMeteorBolt, requestSkillVfx, type MeteorBoltSpawn } from "../worldStore";
import { vfxCatalogById, vfxProfileForCatalogEntry } from "@workspace/game-content";

const TRAIL = 18;

export function MeteorBoltMesh({ spawn }: { spawn: MeteorBoltSpawn }) {
  const root = useRef<THREE.Group>(null);
  const trail = useRef<THREE.Points>(null);
  const done = useRef(false);
  const elapsed = useRef(0);

  const color = useMemo(() => new THREE.Color(spawn.color), [spawn.color]);
  const tex = useMemo(() => getFlameTexture(), []);

  const { vel, pos, gravity, flight, trailPos } = useMemo(() => {
    const origin = spawn.origin.clone();
    const target = spawn.target.clone();
    const horiz = new THREE.Vector3(
      target.x - origin.x,
      0,
      target.z - origin.z,
    ).length();
    const flight = Math.max(0.3, horiz / 15);
    const gravity = new THREE.Vector3(0, -5, 0);
    const vel = target
      .clone()
      .sub(origin)
      .divideScalar(flight)
      .sub(gravity.clone().multiplyScalar(0.5 * flight));
    const trailPos = new Float32Array(TRAIL * 3);
    for (let i = 0; i < TRAIL; i++) {
      trailPos[i * 3] = origin.x;
      trailPos[i * 3 + 1] = origin.y;
      trailPos[i * 3 + 2] = origin.z;
    }
    return { vel, pos: origin.clone(), gravity, flight, trailPos };
  }, [spawn]);

  const trailGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
    const trailColors = new Float32Array(TRAIL * 3);
    for (let i = 0; i < TRAIL; i++) {
      const f = (1 - i / TRAIL) * 1.6;
      trailColors[i * 3] = color.r * f;
      trailColors[i * 3 + 1] = color.g * f;
      trailColors[i * 3 + 2] = color.b * f;
    }
    g.setAttribute("color", new THREE.BufferAttribute(trailColors, 3));
    return g;
  }, [trailPos, color]);

  useFrame((_, delta) => {
    if (done.current || !root.current) return;
    const dt = Math.min(delta, 0.04);
    elapsed.current += dt;

    vel.addScaledVector(gravity, dt);
    pos.addScaledVector(vel, dt);
    root.current.position.copy(pos);

    if (trail.current) {
      const arr = trail.current.geometry.attributes.position.array as Float32Array;
      for (let i = TRAIL - 1; i > 0; i--) {
        arr[i * 3] = arr[(i - 1) * 3];
        arr[i * 3 + 1] = arr[(i - 1) * 3 + 1];
        arr[i * 3 + 2] = arr[(i - 1) * 3 + 2];
      }
      arr[0] = pos.x;
      arr[1] = pos.y;
      arr[2] = pos.z;
      trail.current.geometry.attributes.position.needsUpdate = true;
    }

    const hitGround = pos.y <= 0.08 && elapsed.current > 0.1;
    const expired = elapsed.current > flight * 1.6;
    const nearTarget = pos.distanceTo(spawn.target) < 0.8;

    if (hitGround || nearTarget || expired) {
      done.current = true;
      const entry = vfxCatalogById("fire_dragon");
      if (entry) {
        const dir = spawn.target.clone().sub(pos);
        if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
        dir.normalize();
        requestSkillVfx(vfxProfileForCatalogEntry(entry), pos.clone(), dir);
      }
      removeMeteorBolt(spawn.id);
    }
  });

  return (
    <group ref={root}>
      <GlbModel
        url={VFX_URLS.meteor}
        targetLen={spawn.size * 1.4}
        spin={6}
        fallback={
          <mesh>
            <icosahedronGeometry args={[spawn.size, 1]} />
            <meshBasicMaterial
              color={color}
              blending={THREE.AdditiveBlending}
              transparent
              depthWrite={false}
            />
          </mesh>
        }
      />
      <points ref={trail} geometry={trailGeo} frustumCulled={false}>
        <pointsMaterial
          map={tex}
          size={0.12}
          sizeAttenuation
          transparent
          depthWrite={false}
          vertexColors
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <pointLight color={color} intensity={5} distance={7} />
    </group>
  );
}

export function MeteorBolts({ spawns }: { spawns: MeteorBoltSpawn[] }) {
  return (
    <>
      {spawns.map((s) => (
        <MeteorBoltMesh key={s.id} spawn={s} />
      ))}
    </>
  );
}