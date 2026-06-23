import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { camera as camState, input } from "../controller/inputState";
import { playerPos, playerRef } from "./worldRefs";
import { recoil } from "./shooting";
import { getWeaponState } from "./weaponState";
import { WEAPONS_BY_ID } from "@workspace/character-kit";

// ADS field-of-view: hip-fire wide → zoomed-in while aiming down sights.
const HIP_FOV = 55;
const ADS_FOV = 38;

// Third-person follow camera. Orbits the player using the shared camera state
// (yaw/pitch/distance driven by mouse-look + wheel + right-stick) and damps to
// the target so motion stays smooth. Pulls in + zooms (FOV) while aiming, and
// the centered aim direction climbs/jitters with weapon recoil.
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

    look.current.set(playerPos.x, playerPos.y + height, playerPos.z);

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

    // Recoil kick: nudge the look target so the centered aim ray climbs (pitch)
    // and jitters sideways (yaw). Scaling by `dist` makes the offset read as the
    // small-angle radians stored in `recoil`.
    look.current.y += recoil.camPitch * dist;
    look.current.x += rightX * recoil.camYaw * dist;
    look.current.z += rightZ * recoil.camYaw * dist;

    const k = 1 - Math.exp(-14 * dt);
    camera.position.lerp(desired.current, k);
    target.current.lerp(look.current, k);
    camera.lookAt(target.current);

    // ADS field-of-view zoom (PerspectiveCamera only). Scoped weapons (e.g. the
    // sniper) override the default ADS zoom with their own tighter `scopeFov` —
    // that is the "with scope" vs "no scope" distinction.
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const cam = camera as THREE.PerspectiveCamera;
      const ws = getWeaponState();
      const equipped = ws.enabled && ws.weaponId ? WEAPONS_BY_ID[ws.weaponId] : null;
      const adsFov = equipped?.scopeFov ?? ADS_FOV;
      const wantFov = aim ? adsFov : HIP_FOV;
      const nextFov = THREE.MathUtils.damp(cam.fov, wantFov, 10, dt);
      if (Math.abs(nextFov - cam.fov) > 1e-3) {
        cam.fov = nextFov;
        cam.updateProjectionMatrix();
      }
    }
  });

  return null;
}
