import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { aim, camState, isStrafeLock, playerPos, softLock, softLockTargetPos } from "./worldStore";

const AIM_DISTANCE = 3.2;
const GROUND_Y = 0.04;
const LOCK_LERP = 0.14;

const tmp = new THREE.Vector3();
const tmp2 = new THREE.Vector3();

export function WorldReticle() {
  const grp = useRef<THREE.Group>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  const dotMat = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(() => {
    const g = grp.current;
    if (!g) return;

    const show = isStrafeLock() || softLock.active;
    g.visible = show;
    if (!show) return;

    const yaw = camState.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);

    tmp.set(playerPos.x + fx * AIM_DISTANCE, GROUND_Y, playerPos.z + fz * AIM_DISTANCE);

    const lock = softLock.active ? softLockTargetPos() : null;
    if (lock && (aim.focusEnabled || softLock.active)) {
      const lockGround = tmp2.set(lock.x, GROUND_Y, lock.z);
      const dist = Math.min(Math.max(playerPos.distanceTo(lockGround), 2), 8);
      const dx = lock.x - playerPos.x;
      const dz = lock.z - playerPos.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.01) {
        tmp.set(
          playerPos.x + (dx / len) * dist,
          GROUND_Y,
          playerPos.z + (dz / len) * dist,
        );
      }
      tmp.lerp(lockGround, LOCK_LERP);
    }

    g.position.copy(tmp);

    const hostile = !!lock;
    const color = hostile ? "#ff6b6b" : "#ffd27f";
    ringMat.current?.color.set(color);
    dotMat.current?.color.set(hostile ? "#ffe0e0" : "#fff2cc");
  });

  return (
    <group ref={grp} visible={false}>
      <mesh rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.34, 0.46, 48]} />
        <meshBasicMaterial
          ref={ringMat}
          color="#ffd27f"
          transparent
          opacity={0.85}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.06, 24]} />
        <meshBasicMaterial
          ref={dotMat}
          color="#fff2cc"
          transparent
          opacity={0.9}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}