import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { playerPos, softLock, softLockTargetPos } from "./worldStore";

const HOSTILE = "#ff5d5d";
const LOCKED = "#ffd27f";
const PULSE_SPEED = 4;

/** Ground + chest rings around the Tab/LMB soft-lock target (Danger Room style). */
export function TargetHighlight() {
  const groundRing = useRef<THREE.Mesh>(null);
  const chestRing = useRef<THREE.Mesh>(null);
  const pulse = useRef(0);

  useFrame((_, delta) => {
    const lock = softLock.active ? softLockTargetPos() : null;
    const g = groundRing.current;
    const c = chestRing.current;
    if (!lock || !g || !c) {
      if (g) g.visible = false;
      if (c) c.visible = false;
      return;
    }

    g.visible = true;
    c.visible = true;
    pulse.current += delta * PULSE_SPEED;
    const t = 0.78 + Math.sin(pulse.current) * 0.12;
    const dist = Math.hypot(lock.x - playerPos.x, lock.z - playerPos.z);
    const color = new THREE.Color(dist > 14 ? HOSTILE : LOCKED);

    g.position.set(lock.x, 0.05, lock.z);
    g.scale.setScalar(1.15 * t);
    (g.material as THREE.MeshBasicMaterial).color.copy(color);
    (g.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(pulse.current * 1.4) * 0.15;

    c.position.set(lock.x, lock.y + 1.05, lock.z);
    c.rotation.x = -Math.PI / 2;
    c.scale.setScalar(0.95 * t);
    (c.material as THREE.MeshBasicMaterial).color.copy(color);
    (c.material as THREE.MeshBasicMaterial).opacity = 0.7;
  });

  return (
    <group>
      <mesh ref={groundRing} rotation-x={-Math.PI / 2} visible={false}>
        <ringGeometry args={[0.55, 0.72, 48]} />
        <meshBasicMaterial
          color={LOCKED}
          transparent
          opacity={0.7}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={chestRing} visible={false}>
        <ringGeometry args={[0.42, 0.52, 40]} />
        <meshBasicMaterial
          color={LOCKED}
          transparent
          opacity={0.75}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}