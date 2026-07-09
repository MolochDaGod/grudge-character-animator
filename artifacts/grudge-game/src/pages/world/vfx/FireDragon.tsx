import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { GlbModel } from "./GlbModel";
import { VFX_URLS } from "./vfxCatalog";
import {
  removeFireDragon,
  requestMeteorBolt,
  type FireDragonSpawn,
} from "../worldStore";

const INTRO = 1.1;
const BREATH = 2.5;
const END = 4.0;

export function FireDragonMesh({ spawn }: { spawn: FireDragonSpawn }) {
  const root = useRef<THREE.Group>(null);
  const done = useRef(false);
  const breathed = useRef(false);
  const elapsed = useRef(0);

  const { start, hover } = useMemo(
    () => ({
      start: new THREE.Vector3(2.8, 5.8, 4.8),
      hover: new THREE.Vector3(0, 3.3, 0.4),
    }),
    [],
  );

  useFrame((_, delta) => {
    if (done.current || !root.current) return;
    elapsed.current += delta;
    const e = elapsed.current;
    const p = spawn;

    const k = Math.min(1, e / INTRO);
    const ease = 1 - (1 - k) * (1 - k);
    const x = start.x + (hover.x - start.x) * ease;
    const y = start.y + (hover.y - start.y) * ease + Math.sin(e * 2) * 0.12 * k;
    const z = start.z + (hover.z - start.z) * ease;
    root.current.position.set(x, y, z);
    root.current.rotation.y =
      Math.atan2(0 - x, spawn.target.z - z) + Math.PI;

    const fadeIn = Math.min(1, e / 0.4);
    const fadeOut = e > END - 0.5 ? Math.max(0, (END - e) / 0.5) : 1;
    root.current.scale.setScalar(p.scale * fadeIn * fadeOut);

    if (!breathed.current && e >= BREATH) {
      breathed.current = true;
      const mouth = new THREE.Vector3(x, y - 0.2, z - 1.1);
      requestMeteorBolt({
        origin: mouth,
        target: spawn.target.clone(),
        color: p.color,
        size: p.meteorSize,
      });
    }

    if (e > END) {
      done.current = true;
      removeFireDragon(spawn.id);
    }
  });

  return (
    <group ref={root} position={start.toArray()}>
      <GlbModel
        url={VFX_URLS.dragon}
        targetLen={2.8}
        play
        fallback={
          <mesh>
            <coneGeometry args={[0.5, 1.8, 6]} />
            <meshStandardMaterial
              color={spawn.color}
              emissive={spawn.color}
              emissiveIntensity={0.8}
              roughness={0.5}
            />
          </mesh>
        }
      />
      <pointLight color={spawn.color} intensity={4} distance={9} position={[0, 0, -1]} />
    </group>
  );
}

export function FireDragons({ spawns }: { spawns: FireDragonSpawn[] }) {
  return (
    <>
      {spawns.map((s) => (
        <FireDragonMesh key={s.id} spawn={s} />
      ))}
    </>
  );
}