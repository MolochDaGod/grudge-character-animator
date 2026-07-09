/**
 * Barrel-vision aim — crosshair (camera ray / tab lock) resolves a world focal
 * point; the muzzle/barrel points at that point so TPS over-shoulder shots don't
 * spuriously hit the floor when the reticle is on a target.
 */
import * as THREE from "three";
import {
  groundHit,
  rayAabbT,
  resolveBarrelShot,
  type TargetSpec,
  type Vec3,
} from "./aimMath";
import { aimDirFromNdc, resolveAimNdc } from "./aimState";
import { getSoftLock, lockedTargetWorld } from "./softLock";

/** Chest-height aim plane when the crosshair is not on a target (not floor). */
const AIM_PLANE_Y = 1.35;
const DEFAULT_AIM_DEPTH = 80;
/** Below this camera/barrel pitch we allow ground-plane focal / hits. */
const GROUND_AIM_PITCH = -0.08;

const _camPos = new THREE.Vector3();
const _focal = new THREE.Vector3();
const _lookAt = new THREE.Vector3();

/** Virtual camera riding the muzzle — barrel line-of-sight (sync each frame). */
export const barrelCamera = new THREE.PerspectiveCamera(50, 1, 0.05, 500);

export interface BarrelAimSolution {
  focal: THREE.Vector3;
  cameraDir: THREE.Vector3;
  barrelDir: THREE.Vector3;
  /** Focal came from tab hard-lock world point. */
  hardLock: boolean;
}

/**
 * Resolve where the crosshair points in world space, then the barrel direction
 * from muzzle → focal. Honors soft/hard lock crosshair NDC via resolveAimNdc.
 */
export function resolveBarrelAim(
  camera: THREE.Camera,
  muzzle: THREE.Vector3,
  aiming: boolean,
  targets: readonly TargetSpec[],
  out: BarrelAimSolution,
): BarrelAimSolution {
  camera.getWorldPosition(_camPos);
  const ndc = resolveAimNdc(aiming);
  aimDirFromNdc(camera, ndc.x, ndc.y, out.cameraDir);

  const lock = getSoftLock();
  const locked = lockedTargetWorld();

  if (lock.hardLock && locked) {
    _focal.copy(locked);
    out.hardLock = true;
  } else {
    out.hardLock = false;
    const origin: Vec3 = { x: _camPos.x, y: _camPos.y, z: _camPos.z };
    const dir: Vec3 = {
      x: out.cameraDir.x,
      y: out.cameraDir.y,
      z: out.cameraDir.z,
    };

    let bestT = Infinity;
    for (const tgt of targets) {
      const t = rayAabbT(origin, dir, tgt.min, tgt.max);
      if (t != null && t < bestT) bestT = t;
    }

    if (bestT < Infinity) {
      _focal.set(
        _camPos.x + out.cameraDir.x * bestT,
        _camPos.y + out.cameraDir.y * bestT,
        _camPos.z + out.cameraDir.z * bestT,
      );
    } else if (lock.active && locked) {
      _focal.copy(locked);
    } else if (out.cameraDir.y < GROUND_AIM_PITCH) {
      const floor = groundHit(origin, dir, 0, DEFAULT_AIM_DEPTH);
      _focal.set(floor.point.x, floor.point.y, floor.point.z);
    } else {
      const chest = groundHit(origin, dir, AIM_PLANE_Y, DEFAULT_AIM_DEPTH);
      _focal.set(chest.point.x, chest.point.y, chest.point.z);
    }
  }

  out.focal.copy(_focal);
  out.barrelDir.copy(_focal).sub(muzzle);
  if (out.barrelDir.lengthSq() < 1e-8) out.barrelDir.set(0, 0, -1);
  else out.barrelDir.normalize();

  return out;
}

/** Keep barrelCamera aligned with the live muzzle + barrel direction. */
export function syncBarrelCamera(
  muzzle: THREE.Vector3,
  barrelDir: THREE.Vector3,
  aspect: number,
): void {
  barrelCamera.aspect = aspect;
  barrelCamera.position.copy(muzzle);
  _lookAt.copy(muzzle).add(barrelDir);
  barrelCamera.lookAt(_lookAt);
  barrelCamera.updateProjectionMatrix();
  barrelCamera.updateMatrixWorld(true);
}