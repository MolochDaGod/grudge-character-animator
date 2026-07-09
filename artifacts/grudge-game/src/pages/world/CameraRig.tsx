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

const YAW_SPEED = 1.8;
const HEIGHT_SPEED = 4;
const DIST_SPEED = 5;

const MOUSE_YAW_SENS = 0.0035;
const MOUSE_PITCH_SENS = 0.02;
const WHEEL_ZOOM_SENS = 0.012;
const WHEEL_MAX_STEP = 50;
const FOLLOW_RATE = 18;
const RMB_TAP_MS = 220;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function CameraRig({ mode }: { mode: CameraMode }) {
  const { camera, gl, scene } = useThree();
  const target = new THREE.Vector3();

  useEffect(() => {
    const el = gl.domElement;
    let dragging = false;
    let rmbDownAt = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 0) {
        // Focused (RMB hold or sticky focus): LMB = simple light attack (1H slash).
        // Unfocused: LMB picks soft-lock target.
        if (aim.focusEnabled || aim.rmb) requestAttack();
        else pickTargetFromPointer(e, camera, scene, el);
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
      rmbDownAt = performance.now();
      aim.rmb = true;
      void el.requestPointerLock?.();
      e.preventDefault();
    };

    const onPointerMove = (e: PointerEvent) => {
      const locked = document.pointerLockElement === el;
      if (!locked) {
        if (e.buttons === 0) dragging = false;
        if (!dragging) return;
      }
      camState.yaw -= e.movementX * MOUSE_YAW_SENS;
      camState.height += e.movementY * MOUSE_PITCH_SENS;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        if (performance.now() - rmbDownAt < RMB_TAP_MS) toggleFocusMode();
        dragging = false;
        aim.rmb = false;
        if (document.pointerLockElement === el) document.exitPointerLock?.();
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const step = Math.sign(e.deltaY) * Math.min(Math.abs(e.deltaY), WHEEL_MAX_STEP);
      camState.dist += step * WHEEL_ZOOM_SENS;
    };
    const onContextMenu = (e: Event) => e.preventDefault();
    const onPointerLockChange = () => {
      if (document.pointerLockElement !== el) {
        dragging = false;
        aim.rmb = false;
      }
    };
    const onBlur = () => {
      dragging = false;
      aim.rmb = false;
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
  }, [gl, camera, scene]);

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