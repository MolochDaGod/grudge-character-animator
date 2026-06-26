import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { camState, playerPos } from "./worldStore";

// World-space aim reticle: a glowing ring on the ground a few units in front of
// the character along the camera-forward (aim) direction. Gives a visible aim
// point that the primary attack (LMB) and weapon skills fire toward. Purely
// cosmetic — it reads the SAME forward math (camState.yaw) that GameCharacter's
// body facing (camFwdYaw) and SkillVfxOverlay's cast direction use, so the marker
// always lines up with where casts actually go.
const AIM_DISTANCE = 3.2; // world units ahead of the character
const GROUND_Y = 0.04; // sit just above the floor to avoid z-fighting

export function WorldReticle() {
  const grp = useRef<THREE.Group>(null);

  useFrame(() => {
    const g = grp.current;
    if (!g) return;
    const yaw = camState.yaw;
    // Camera-forward (away from camera): matches camFwdYaw =
    // atan2(-sin(yaw), -cos(yaw)) used by the character + VFX bridge.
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
      {/* Flat ground ring */}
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
      {/* Center dot */}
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
  );
}
