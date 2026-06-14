import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { camera as camState, input } from "../controller/inputState";
import { playerPos, playerRef } from "./worldRefs";

// Third-person follow camera. Orbits the player using the shared camera state
// (yaw/pitch/distance driven by mouse-look + wheel + right-stick) and damps to
// the target so motion stays smooth. Pulls in slightly while aiming.
export function CameraRig() {
  const { camera } = useThree();
  const target = useRef(new THREE.Vector3());
  const desired = useRef(new THREE.Vector3());
  const look = useRef(new THREE.Vector3());

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const aim = input.aim;
    const dist = aim ? Math.max(2.4, camState.distance * 0.6) : camState.distance;
    const height = playerRef.headHeight;

    look.current.set(
      playerPos.x,
      playerPos.y + height,
      playerPos.z,
    );

    const cosP = Math.cos(camState.pitch);
    const ox = Math.sin(camState.yaw) * cosP * dist;
    const oz = Math.cos(camState.yaw) * cosP * dist;
    const oy = Math.sin(camState.pitch) * dist;

    // Over-the-shoulder offset while aiming — peek past the player's RIGHT
    // shoulder (screen-right = world -X behind the character).
    const shoulder = aim ? 0.55 : 0;
    const rightX = -Math.cos(camState.yaw);
    const rightZ = Math.sin(camState.yaw);

    desired.current.set(
      look.current.x - ox + rightX * shoulder,
      look.current.y + oy,
      look.current.z - oz + rightZ * shoulder,
    );

    const k = 1 - Math.exp(-14 * dt);
    camera.position.lerp(desired.current, k);
    target.current.lerp(look.current, k);
    camera.lookAt(target.current);
  });

  return null;
}
