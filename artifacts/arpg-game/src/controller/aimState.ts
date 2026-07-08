// Non-reactive aim pointer + ray helpers. Written by input listeners and the
// frame loop; read by HeavyRig (shot direction) and the crosshair overlay.
//
// Aim model (standard TPS):
// - Reticle at screen center; mouse rotates the orbit camera (pointer lock).
// - Tab lock: invisible soft box (weapon/tier sized); RMB = hard lock toward target.
// - ` toggles OS mouse for HUD — no reticle / no camera drag.

import * as THREE from "three";
import { getSoftLock, softLockAimPx } from "./softLock";

/** Normalized device coords (-1..1, y up) + client pixels for the HUD overlay. */
export const aimPointer = {
  ndcX: 0,
  ndcY: 0,
  px: 0,
  py: 0,
  inside: false,
};

const _resolvedNdc = new THREE.Vector2();

const pointerListeners = new Set<() => void>();

export function subscribeAimPointer(listener: () => void): () => void {
  pointerListeners.add(listener);
  return () => pointerListeners.delete(listener);
}

export function getAimPointer(): typeof aimPointer {
  return aimPointer;
}

export function emitAimPointer(): void {
  for (const l of pointerListeners) l();
}

export function updateAimPointerFromEvent(
  e: PointerEvent | MouseEvent,
  rect: DOMRect,
): void {
  aimPointer.px = e.clientX;
  aimPointer.py = e.clientY;
  aimPointer.ndcX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  aimPointer.ndcY = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  aimPointer.inside = true;
  emitAimPointer();
}

/** Snap the aim pointer to screen center (ADS / pointer-lock). */
export function centerAimPointer(rect: DOMRect): void {
  aimPointer.px = rect.left + rect.width / 2;
  aimPointer.py = rect.top + rect.height / 2;
  aimPointer.ndcX = 0;
  aimPointer.ndcY = 0;
  aimPointer.inside = true;
  emitAimPointer();
}

let _aimRect: DOMRect | null = null;

export function setAimCanvasRect(rect: DOMRect): void {
  _aimRect = rect;
}

/**
 * NDC for ballistics / body yaw.
 * - Default: screen center (camera look ray).
 * - Tab lock: smoothed crosshair inside invisible weapon-sized box.
 */
export function resolveAimNdc(_aiming: boolean): THREE.Vector2 {
  const lock = getSoftLock();
  if (lock.active && _aimRect) {
    const a = softLockAimPx(_aimRect);
    _resolvedNdc.set(a.ndcX, a.ndcY);
    return _resolvedNdc;
  }
  _resolvedNdc.set(0, 0);
  return _resolvedNdc;
}

/**
 * Camera-space aim direction (legacy). Prefer `resolveBarrelAim` for shots/IK —
 * barrel line from muzzle → crosshair focal avoids TPS floor grazes.
 */
export function resolveAimDir(
  camera: THREE.Camera,
  aiming: boolean,
  out: THREE.Vector3,
): THREE.Vector3 {
  const ndc = resolveAimNdc(aiming);
  return aimDirFromNdc(camera, ndc.x, ndc.y, out);
}

const _ndc = new THREE.Vector2();
const _ray = new THREE.Raycaster();

/** Unit world direction through a screen point (NDC). */
export function aimDirFromNdc(
  camera: THREE.Camera,
  ndcX: number,
  ndcY: number,
  out: THREE.Vector3,
): THREE.Vector3 {
  _ndc.set(ndcX, ndcY);
  _ray.setFromCamera(_ndc, camera);
  return out.copy(_ray.ray.direction).normalize();
}

/** Horizontal facing yaw for a unit direction on the XZ plane. */
export function yawFromDir(dir: THREE.Vector3): number {
  return Math.atan2(dir.x, dir.z);
}