import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { CameraMode } from "./worldStore.modes";
import { CAM_MODES } from "./worldStore.modes";
import { camHold, camState, playerPos } from "./worldStore";

const YAW_SPEED = 1.8; // rad/s
const HEIGHT_SPEED = 4; // units/s
const DIST_SPEED = 5; // units/s

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// Third-person / overhead camera. Integrates held camera nudges into camState,
// then orbits the camera around the player at the active mode's base distance +
// height (offset by the user nudges). RTS sits nearly overhead; action/mmo trail
// behind at the orbit yaw. Position is damped toward the target for smoothness.
export function CameraRig({ mode }: { mode: CameraMode }) {
  const { camera } = useThree();
  const target = new THREE.Vector3();

  useFrame((_, delta) => {
    if (camHold.left) camState.yaw += YAW_SPEED * delta;
    if (camHold.right) camState.yaw -= YAW_SPEED * delta;
    if (camHold.up) camState.height += HEIGHT_SPEED * delta;
    if (camHold.down) camState.height -= HEIGHT_SPEED * delta;
    if (camHold.zin) camState.dist -= DIST_SPEED * delta;
    if (camHold.zout) camState.dist += DIST_SPEED * delta;

    const base = CAM_MODES[mode];
    camState.height = clamp(camState.height, base.minHeight - base.height, base.maxHeight - base.height);
    camState.dist = clamp(camState.dist, base.minDist - base.dist, base.maxDist - base.dist);

    const height = base.height + camState.height;
    const dist = base.dist + camState.dist;
    const horiz = mode === "rts" ? base.horiz : dist;
    const yaw = camState.yaw;

    target.set(
      playerPos.x + Math.sin(yaw) * horiz,
      playerPos.y + height,
      playerPos.z + Math.cos(yaw) * horiz,
    );
    const damp = 1 - Math.pow(0.0001, delta);
    camera.position.lerp(target, damp);
    camera.lookAt(playerPos.x, playerPos.y + base.lookHeight, playerPos.z);
  });

  return null;
}
