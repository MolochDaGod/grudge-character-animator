import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { camState, playerPos, softLockTargetPos } from "./worldStore";

// World-space aim reticle: ground ring along camera-forward, or a soft-lock bracket
// on the Tab-selected target. Cosmetic only — uses the same forward math as
// GameCharacter body facing and SkillVfxOverlay cast direction.
const AIM_DISTANCE = 3.2;
const GROUND_Y = 0.04;
const LOCK_Y_OFFSET = 1.05;

export function WorldReticle() {
  const grp = useRef<THREE.Group>(null);
  const lockRing = useRef<THREE.Mesh>(null);
  const groundRing = useRef<THREE.Group>(null);

  useFrame(() => {
    const g = grp.current;
    if (!g) return;

    const lockPos = softLockTargetPos();
    const showLock = !!lockPos;

    if (groundRing.current) groundRing.current.visible = !showLock;
    if (lockRing.current) lockRing.current.visible = showLock;

    if (showLock && lockPos) {
      g.position.set(lockPos.x, lockPos.y + LOCK_Y_OFFSET, lockPos.z);
      return;
    }

    const yaw = camState.yaw;
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    g.position.set(
      playerPos.x + fx * AIM_DISTANCE,
      GROUND_Y,
      playerPos.z + fz * AIM_DISTANCE,
    );
  });

  return (
    <group ref={grp}>
      <group ref={groundRing}>
        <mesh rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.34, 0.46, 48]} />
          <meshBasicMaterial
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
            color="#fff2cc"
            transparent
            opacity={0.9}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
      <mesh ref={lockRing} visible={false}>
        <ringGeometry args={[0.42, 0.52, 4]} />
        <meshBasicMaterial
          color="#ff6b4a"
          transparent
          opacity={0.92}
          depthWrite={false}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}