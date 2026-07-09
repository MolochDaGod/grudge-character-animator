import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { camera as camState, input } from "../controller/inputState";
import { angleDelta } from "../controller/tpsMath";
import { hardLockCameraAssistRate, lockedTargetWorld } from "../controller/softLock";
import { playerPos, playerRef, courseRefs } from "./worldRefs";
import { clampDelta } from "./frameMath";
import { recoil, shake } from "./shooting";
import { getWeaponState } from "./weaponState";
import { setCombatCamView } from "./combatCamera";
import { WEAPONS_BY_ID } from "@workspace/character-kit";

// ADS field-of-view: hip-fire wide → zoomed-in while aiming down sights.
const HIP_FOV = 55;
const ADS_FOV = 38;

// Fallback shake amplitudes when profile is unset (see CameraRig frame loop).
const SHAKE_TRANS_FALLBACK = 0.14;
const SHAKE_ROLL_FALLBACK = 0.035;

// Module scratch — reused each frame for the camera-collision cast (no alloc).
const _pivot = new THREE.Vector3();
const _toTarget = new THREE.Vector3();

// Fortnite-mode follow from grudge-third-person-controller: separate position vs
// look-at smoothing so the shoulder orbit settles without laggy framing.
const CAM_POS_SMOOTH = 15;
const CAM_LOOK_SMOOTH = 18;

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
    const dt = clampDelta(rawDt);
    const aim = input.aim;
    const ws = getWeaponState();
    const cam = ws.camera;

    // RMB hard-lock: gently rotate orbit toward the tab-selected target.
    const assistRate = hardLockCameraAssistRate(aim, ws.weaponId);
    if (assistRate > 0) {
      const world = lockedTargetWorld();
      if (world) {
        _toTarget.copy(world).sub(camera.position);
        if (_toTarget.lengthSq() > 1e-6) {
          _toTarget.normalize();
          const targetYaw = Math.atan2(_toTarget.x, _toTarget.z);
          const targetPitch = Math.asin(THREE.MathUtils.clamp(_toTarget.y, -1, 1));
          const k = 1 - Math.exp(-assistRate * dt);
          camState.yaw += angleDelta(camState.yaw, targetYaw) * k;
          camState.pitch += (targetPitch - camState.pitch) * k;
          camState.pitch = Math.min(1.1, Math.max(-0.4, camState.pitch));
        }
      }
    }

    // Aiming pulls the orbit in (closer + over the shoulder); the pull-in factor
    // and floor are live-tunable so the ADS framing reads right on a real GPU.
    const dist = aim
      ? Math.max(cam.adsMinDistance, camState.distance * cam.adsDistanceScale)
      : camState.distance;
    const height = playerRef.headHeight + (aim ? cam.adsHeight : cam.hipHeight);

    look.current.set(playerPos.x, playerPos.y + height, playerPos.z);

    const cosP = Math.cos(camState.pitch);
    const ox = Math.sin(camState.yaw) * cosP * dist;
    const oz = Math.cos(camState.yaw) * cosP * dist;
    const oy = Math.sin(camState.pitch) * dist;

    // Over-the-shoulder lateral offset — wider while aiming, configurable hip
    // carry while not. `right` is the camera's world-space right vector (yaw).
    const shoulder = aim ? cam.adsShoulder : cam.hipShoulder;
    const rightX = Math.cos(camState.yaw);
    const rightZ = -Math.sin(camState.yaw);

    // Recoil kick: nudge the look target so the centered aim ray climbs (pitch)
    // and jitters sideways (yaw). Scaling by `dist` makes the offset read as the
    // small-angle radians stored in `recoil`.
    look.current.y += recoil.camPitch * dist;
    look.current.x += rightX * recoil.camYaw * dist;
    look.current.z += rightZ * recoil.camYaw * dist;

    // Pivot the desired camera position around the (shoulder-shifted) look point,
    // then pull it in if course geometry would clip the line of sight.
    const pivotX = look.current.x + rightX * shoulder;
    const pivotZ = look.current.z + rightZ * shoulder;
    desired.current.set(pivotX - ox, look.current.y + oy, pivotZ - oz);

    const world = courseRefs.collision;
    if (world) {
      _pivot.set(pivotX, look.current.y, pivotZ);
      const clear = world.cameraCast(_pivot, desired.current);
      const full = _pivot.distanceTo(desired.current);
      if (clear < full && full > 1e-4) {
        const t = clear / full;
        desired.current.set(
          pivotX + (desired.current.x - pivotX) * t,
          look.current.y + (desired.current.y - look.current.y) * t,
          pivotZ + (desired.current.z - pivotZ) * t,
        );
      }
    }

    const posK = 1 - Math.exp(-CAM_POS_SMOOTH * dt);
    const lookK = 1 - Math.exp(-CAM_LOOK_SMOOTH * dt);
    camera.position.lerp(desired.current, posK);
    target.current.lerp(look.current, lookK);
    camera.lookAt(target.current);

    // Gunfire camera shake — applied AFTER lookAt so it's a true offset on the
    // settled framing, not something the lerp/lookAt fights. Shake amplitude is
    // trauma² (soft single shot → hard rattle under auto-fire). Two summed sines
    // per axis at incommensurate frequencies read as non-repeating noise without
    // any allocation. Translate on the camera's LOCAL axes (screen-space punch)
    // and add a small roll so the kick feels rotational, not just a slide.
    if (shake.trauma > 1e-4) {
      const prof = shake.profile;
      const trans = prof.trans ?? SHAKE_TRANS_FALLBACK;
      const roll = prof.roll ?? SHAKE_ROLL_FALLBACK;
      const f = prof.freq ?? 1;
      const s = shake.trauma * shake.trauma;
      const t = shake.time;
      const nx =
        Math.sin(t * 61 * f) * 0.6 +
        Math.sin(t * 113 * f + 1.7) * 0.4 +
        shake.yawBias;
      const ny = Math.sin(t * 47 * f + 1.3) * 0.6 + Math.sin(t * 97 * f + 0.5) * 0.4;
      const nr = Math.sin(t * 53 * f + 2.1);
      camera.translateX(nx * s * trans);
      camera.translateY(ny * s * trans);
      camera.rotateZ(nr * s * roll);
    }

    // ADS field-of-view zoom (PerspectiveCamera only). Scoped weapons (e.g. the
    // sniper) override the default ADS zoom with their own tighter `scopeFov` —
    // that is the "with scope" vs "no scope" distinction.
    let adsBlend = 0;
    let scopeBlend = 0;
    let scoped = false;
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
      adsBlend = aim
        ? THREE.MathUtils.clamp((HIP_FOV - cam.fov) / (HIP_FOV - adsFov + 1e-6), 0, 1)
        : 0;
      scoped = !!(aim && equipped?.scopeFov != null && equipped.scopeFov < ADS_FOV - 2);
      scopeBlend = scoped ? adsBlend : 0;
    }
    // Publish to HUD reticle / scope overlay (production wire — no placeholder).
    setCombatCamView({ aiming: aim, scoped, adsBlend, scopeBlend });
  });

  return null;
}
