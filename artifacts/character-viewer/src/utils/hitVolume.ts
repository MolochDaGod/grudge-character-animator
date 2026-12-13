/**
 * Hit-volume math for the Warlords viewer combat lab.
 * Capsule = segment + radius; used during impact windows only.
 */
import * as THREE from "three";
import type { HitVolumeSpec } from "@workspace/game-content";
import {
  hitVolumeLength,
  hitVolumeRadius,
} from "@workspace/game-content";

/** Closest distance² from point `p` to segment a→b. */
export function distSqPointSegment(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const apx = p.x - a.x;
  const apy = p.y - a.y;
  const apz = p.z - a.z;
  const ab2 = abx * abx + aby * aby + abz * abz;
  let t = ab2 > 1e-12 ? (apx * abx + apy * aby + apz * abz) / ab2 : 0;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = a.x + abx * t - p.x;
  const dy = a.y + aby * t - p.y;
  const dz = a.z + abz * t - p.z;
  return dx * dx + dy * dy + dz * dz;
}

/** True if capsule (segment a→b + radius r) intersects sphere (c, sr). */
export function capsuleHitsSphere(
  a: THREE.Vector3,
  b: THREE.Vector3,
  capsuleR: number,
  c: THREE.Vector3,
  sphereR: number,
): boolean {
  const lim = capsuleR + sphereR;
  return distSqPointSegment(c, a, b) <= lim * lim;
}

/**
 * Build capsule endpoints: grip/hand world → tip world (actual blade span).
 * Falls back to tip − length·edge when grip is omitted or coincident with tip.
 */
export function capsuleEndsFromTip(
  tipWorld: THREE.Vector3,
  edgeWorldUnit: THREE.Vector3,
  length: number,
  outA: THREE.Vector3,
  outB: THREE.Vector3,
  gripWorld?: THREE.Vector3,
): void {
  outB.copy(tipWorld);
  if (gripWorld && tipWorld.distanceToSquared(gripWorld) > 1e-6) {
    outA.copy(gripWorld);
    return;
  }
  outA.copy(tipWorld).addScaledVector(edgeWorldUnit, -Math.max(0.01, length));
}

export function volumeParams(spec: HitVolumeSpec): {
  length: number;
  radius: number;
} {
  return {
    length: Math.max(0.01, hitVolumeLength(spec)),
    radius: Math.max(0.01, hitVolumeRadius(spec)),
  };
}
