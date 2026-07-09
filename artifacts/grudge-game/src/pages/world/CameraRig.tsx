import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { CameraMode } from "./worldStore.modes";
import { CAM_MODES } from "./worldStore.modes";
import {
  aim,
  camHold,
  camState,
  playerPos,
  requestAttack,
  requestHeavyAttack,
  toggleFocusMode,
} from "./worldStore";
import { pickTargetFromPointer } from "./combatPick";
import { aim, camHold, camState, playerPos, requestAttack, requestHeavyAttack } from "./worldStore";

const YAW_SPEED = 1.8; // rad/s
const HEIGHT_SPEED = 4; // units/s
const DIST_SPEED = 5; // units/s

// Mouse-look feel (borrowed from Bence Madar's "ThreeJS TPS" controller): drag to
// orbit (yaw + pitch-as-height), wheel to zoom. Both feed the SAME camState
// offsets the on-screen pads use, so the two input paths stay consistent.
const MOUSE_YAW_SENS = 0.0035; // rad per pixel of horizontal drag
const MOUSE_PITCH_SENS = 0.02; // height-units per pixel of vertical drag
const WHEEL_ZOOM_SENS = 0.012; // dist-units per (clamped) wheel delta
const WHEEL_MAX_STEP = 50; // clamp wild trackpad/mouse-wheel spikes
// How fast the camera position chases its target (1/sec). Snappier than a pure
// trailing lerp so mouse-look feels direct rather than laggy.
const FOLLOW_RATE = 16;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// Third-person / overhead camera. Integrates held camera nudges into camState,
// then orbits the camera around the player at the active mode's base distance +
// height (offset by the user nudges). RTS sits nearly overhead; action/mmo trail
// behind at the orbit yaw. Position is damped toward the target for smoothness.
export function CameraRig({ mode }: { mode: CameraMode }) {
  const { camera, gl } = useThree();
  const target = new THREE.Vector3();

  // Mouse-look + wheel-zoom bound to the actual GL canvas. LEFT button = primary
  // attack (not camera). RIGHT button drives orbit + strafe/focus and grabs
  // pointer lock for unbounded rotation. Listeners gate on a drag that ORIGINATED
  // on the canvas (or active pointer lock), so the on-screen HUD overlays never
  // trigger a camera drag, and releasing LMB to attack never drops the RMB lock.
  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;

    const onPointerDown = (e: PointerEvent) => {
      // LMB = primary attack, fired along camera-forward (where the aim reticle
      // sits). It no longer drags the camera — orbiting lives on the right button.
      if (e.button === 0) {
        // Focused (RMB hold or sticky focus): LMB = simple light attack (1H slash).
        // Unfocused: LMB picks soft-lock target.
        if (aim.focusEnabled || aim.rmb) requestAttack();
        else pickTargetFromPointer(e, camera, scene, el);
        requestAttack();
        e.preventDefault();
        return;
      }
      if (e.button === 1) {
        requestHeavyAttack();
        e.preventDefault();
        return;
      }
      // Middle mouse — uppercut knock-up (not camera / not heavy finisher).
      if (e.button === 1) {
        requestHeavyAttack();
        e.preventDefault();
        return;
      }
      if (e.button !== 2) return;
      dragging = true;
      aim.rmb = true; // RMB held → orbit + strafe/focus mode (read by GameCharacter)
      void el.requestPointerLock?.();
      e.preventDefault();
    };
    const onPointerMove = (e: PointerEvent) => {
      const locked = document.pointerLockElement === el;
      // When not pointer-locked, a drag is only live while a button is actually
      // held. This self-heals a stale `dragging` flag if the corresponding
      // pointerup was missed (e.g. released off-window) so the camera can't get
      // stuck spinning.
      if (!locked) {
        if (e.buttons === 0) dragging = false;
        if (!dragging) return;
      }
      camState.yaw -= e.movementX * MOUSE_YAW_SENS;
      camState.height += e.movementY * MOUSE_PITCH_SENS;
    };
    const onPointerUp = (e: PointerEvent) => {
      // Only the right button drives orbit/strafe + pointer lock, so releasing
      // LMB (attack) must NOT drop the lock or stop an in-progress RMB drag.
      if (e.button === 2) {
        dragging = false;
        aim.rmb = false; // release strafe/focus
        if (document.pointerLockElement === el) document.exitPointerLock?.();
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), WHEEL_MAX_STEP);
      camState.dist += step * WHEEL_ZOOM_SENS;
    };
    const onContextMenu = (e: Event) => e.preventDefault();
    // Exiting pointer lock (Esc, OS, tab switch) or losing window focus must
    // clear the drag flag, otherwise a stale `dragging=true` would keep steering.
    const onPointerLockChange = () => {
      if (document.pointerLockElement !== el) {
        dragging = false;
        // Lock can exit via Esc/OS without a right-button pointerup, which would
        // otherwise leave strafe/focus latched on. Clear it here too.
        aim.rmb = false;
      }
    };
    const onBlur = () => {
      dragging = false;
      aim.rmb = false; // never leave strafe/focus stuck when focus is lost
    };

    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("contextmenu", onContextMenu);
    document.addEventListener("pointerlockchange", onPointerLockChange);
    window.addEventListener("blur", onBlur);
    return () => {
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("contextmenu", onContextMenu);
      document.removeEventListener("pointerlockchange", onPointerLockChange);
      window.removeEventListener("blur", onBlur);
      if (document.pointerLockElement === el) document.exitPointerLock?.();
    };
  }, [gl]);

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
    const damp = 1 - Math.exp(-FOLLOW_RATE * delta);
    camera.position.lerp(target, damp);
    camera.lookAt(playerPos.x, playerPos.y + base.lookHeight, playerPos.z);
  });

  return null;
}
