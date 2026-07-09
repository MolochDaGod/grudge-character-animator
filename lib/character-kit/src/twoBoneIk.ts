// ── Generic two-bone IK (three-only, GPU-free) ───────────────────────────────
//
// An analytic two-bone solver that pins a limb's TIP bone onto a world-space
// target by bending the chain root→mid→tip (e.g. shoulder→elbow→hand). Used by
// the arpg-game Heavy to pull the support hand onto a two-handed weapon's
// foregrip every frame, after the AnimationMixer has posed the skeleton.
//
// The solve is axis-agnostic: it never assumes which local axis a Mixamo bone
// points down. It works purely from the bones' current WORLD positions, so it
// applies to any humanoid rig (Mixamo `mixamorig:` / `mixamorig1:` / Bip001…).
// Because it manipulates THREE.Object3D world matrices (no WebGL), the result is
// fully verifiable headlessly — see scripts/.../verify (tip converges on target).
//
// Mirrors the law-of-cosines math in character-viewer armIk.ts / grudge-game
// footIkMath.ts; this shared copy lives in the kit so leaf artifacts can import
// one source instead of re-duplicating it.

import * as THREE from "three";

/**
 * Interior angle (radians, 0..π) opposite side `c` in a triangle whose other two
 * sides are `a` and `b`. Clamped so float drift / a degenerate triangle can
 * never produce a NaN from acos.
 */
export function lawOfCosinesAngle(a: number, b: number, c: number): number {
  if (a <= 0 || b <= 0) return 0;
  const cos = (a * a + b * b - c * c) / (2 * a * b);
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

/**
 * Clamp a desired root→tip reach into the chain's mechanical range: never
 * shorter than the folded minimum (|bone1−bone2|) nor longer than fully straight
 * (bone1+bone2), both held `margin` inside so the joint never locks dead-straight
 * or fully collapses.
 */
export function clampReach(
  dist: number,
  bone1: number,
  bone2: number,
  margin: number,
): number {
  const min = Math.abs(bone1 - bone2) + margin;
  const max = bone1 + bone2 - margin;
  if (max <= min) return min;
  return Math.max(min, Math.min(max, dist));
}

// Module scratch — zero per-frame allocation.
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _t = new THREE.Vector3();
const _ab = new THREE.Vector3();
const _ac = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _dAT = new THREE.Vector3();
const _dirRoot = new THREE.Vector3();
const _bPrime = new THREE.Vector3();
const _targetPt = new THREE.Vector3();
const _dq = new THREE.Quaternion();
const _wq = new THREE.Quaternion();
const _pq = new THREE.Quaternion();
const _qRoot = new THREE.Quaternion();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0);

// Pre-multiply a WORLD-space delta quaternion onto a bone's world orientation,
// writing the result back as a local quaternion (relative to its parent), then
// refresh this bone + descendants so subsequent getWorldPosition reads are live.
function applyDeltaWorld(bone: THREE.Object3D, deltaWorld: THREE.Quaternion): void {
  bone.getWorldQuaternion(_wq);
  _wq.premultiply(deltaWorld);
  if (bone.parent) {
    bone.parent.getWorldQuaternion(_pq).invert();
    bone.quaternion.copy(_pq).multiply(_wq);
  } else {
    bone.quaternion.copy(_wq);
  }
  bone.updateWorldMatrix(false, true);
}

// Rotate a bone in WORLD space so its current `fromDir` aligns to `toDir`.
function alignBoneWorld(
  bone: THREE.Object3D,
  fromDir: THREE.Vector3,
  toDir: THREE.Vector3,
): void {
  if (fromDir.lengthSq() < 1e-12 || toDir.lengthSq() < 1e-12) return;
  _dq.setFromUnitVectors(fromDir.clone().normalize(), toDir.clone().normalize());
  applyDeltaWorld(bone, _dq);
}

/**
 * Analytic two-bone IK. Bends root→mid→tip so `tip` lands on `targetWorld`,
 * keeping the limb's current bend side. Implemented as a geometric construction:
 * place the elbow analytically (law of cosines), then align bone1 onto a→elbow
 * and bone2 onto elbow→target with `setFromUnitVectors`. This is sign-tolerant —
 * convergence does not depend on getting a rotation sign right — so the tip
 * always reaches a reachable target. `poleHint` only matters when the limb is
 * dead-straight (no current bend plane to read).
 *
 * Operates in world space and writes local bone quaternions; call AFTER the
 * AnimationMixer has updated the skeleton this frame.
 */
export function solveTwoBoneIk(
  root: THREE.Object3D,
  mid: THREE.Object3D,
  tip: THREE.Object3D,
  targetWorld: THREE.Vector3,
  poleHint?: THREE.Vector3,
): void {
  root.updateWorldMatrix(true, true);
  root.getWorldPosition(_a);
  mid.getWorldPosition(_b);
  tip.getWorldPosition(_c);
  _t.copy(targetWorld);

  const lenAB = _a.distanceTo(_b);
  const lenBC = _b.distanceTo(_c);
  if (lenAB < 1e-5 || lenBC < 1e-5) return;
  const dist = clampReach(_a.distanceTo(_t), lenAB, lenBC, 1e-3);

  // Direction root→target (clamped target point sits `dist` along it).
  _dAT.copy(_t).sub(_a);
  if (_dAT.lengthSq() < 1e-12) return;
  _dAT.normalize();
  _targetPt.copy(_a).addScaledVector(_dAT, dist);

  // Bend-plane axis from the current pose; fall back to poleHint when straight.
  _ab.copy(_b).sub(_a);
  _ac.copy(_c).sub(_a);
  _axis.copy(_ab).cross(_ac);
  if (_axis.lengthSq() < 1e-9) {
    _v2.copy(poleHint ?? _UP);
    _axis.copy(_dAT).cross(_v2);
    if (_axis.lengthSq() < 1e-9) {
      _v2.set(1, 0, 0);
      _axis.copy(_dAT).cross(_v2);
      if (_axis.lengthSq() < 1e-9) _axis.set(0, 0, 1);
    }
  }
  _axis.normalize();

  // Elbow position: rotate the root→target dir by the root interior angle about
  // the bend axis, step `lenAB` along it. The elbow side follows the current
  // pose's bend normal, so the limb keeps bending the way it already does.
  const rootAngle = lawOfCosinesAngle(lenAB, dist, lenBC);
  _qRoot.setFromAxisAngle(_axis, rootAngle);
  _dirRoot.copy(_dAT).applyQuaternion(_qRoot);
  _bPrime.copy(_a).addScaledVector(_dirRoot, lenAB);

  // 1) Aim bone1 (root) from its current child dir onto a→elbow.
  alignBoneWorld(root, _ab, _v1.copy(_bPrime).sub(_a));

  // 2) Aim bone2 (mid) from its current tip dir onto elbow→target.
  mid.getWorldPosition(_b);
  tip.getWorldPosition(_c);
  alignBoneWorld(mid, _v1.copy(_c).sub(_b), _v2.copy(_targetPt).sub(_b));
}

const _blendTip = new THREE.Vector3();
const _blendTarget = new THREE.Vector3();

/**
 * Partial foregrip reach — blends from the clip's hand position toward the target
 * so IK glues the palm without overwriting the stance animation.
 */
export function solveTwoBoneIkBlended(
  root: THREE.Object3D,
  mid: THREE.Object3D,
  tip: THREE.Object3D,
  targetWorld: THREE.Vector3,
  weight: number,
  poleHint?: THREE.Vector3,
): void {
  const w = Math.max(0, Math.min(1, weight));
  if (w < 1e-4) return;
  tip.updateWorldMatrix(true, false);
  tip.getWorldPosition(_blendTip);
  _blendTarget.copy(_blendTip).lerp(targetWorld, w);
  solveTwoBoneIk(root, mid, tip, _blendTarget, poleHint);
}

/** Find the first bone whose name ends with `suffix` (case-insensitive). */
export function findBoneBySuffix(
  rootObj: THREE.Object3D,
  suffix: string,
): THREE.Bone | undefined {
  const s = suffix.toLowerCase();
  let found: THREE.Bone | undefined;
  rootObj.traverse((o) => {
    if (!found && (o as THREE.Bone).isBone && o.name.toLowerCase().endsWith(s)) {
      found = o as THREE.Bone;
    }
  });
  return found;
}
