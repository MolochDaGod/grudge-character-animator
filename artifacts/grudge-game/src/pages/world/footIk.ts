// ── Foot IK applier (three.js, GPU-side) ─────────────────────────────────────
//
// Plants the character's feet on the ground every frame AFTER the animation mixer
// has posed the skeleton. Two passes, the standard game approach:
//   1. Ray-cast straight down under each foot to find the ground, then sink the
//      pelvis just enough that the lowest-grounded foot can still reach (legs on a
//      higher step simply bend instead).
//   2. Analytic two-bone IK per leg (thigh + calf) to land each foot on its ground
//      contact at the foot's natural rest height, easing in/out via a blend weight.
//
// The pure trig (law-of-cosines solve, reach clamp, pelvis-drop, weight damp) lives
// in `footIkMath.ts` and is asserted by the headless harness. This file is the
// three.js glue: bone world↔local quaternion math (mirrors ragdoll.ts) plus a
// caller-supplied ground ray. It NEVER touches physics colliders — the Rapier
// capsule and world colliders are unchanged; this is purely cosmetic skeleton posing.
//
// Signs that can't be verified without a GPU (which bend axis a knee folds about)
// are resolved at runtime by measuring the foot distance before/after and flipping
// if the rotation made it worse — so the solve self-corrects rather than guessing.

import * as THREE from "three";
import {
  clampReach,
  dampWeight,
  lawOfCosinesAngle,
  pelvisDrop,
  solveTwoBoneAngles,
  type FootIkTune,
} from "./footIkMath";

/** Ground query: world XZ + a start Y → world ground Y under that point, or null. */
export type GroundRay = (x: number, y: number, z: number) => number | null;

interface Leg {
  thigh: THREE.Object3D;
  calf: THREE.Object3D;
  foot: THREE.Object3D;
  /** Foot-bone world height above the ground in the flat rest stance (calibrated once). */
  restOffset: number;
}

const BONE_NAMES = [
  { thigh: "Bip001_L_Thigh", calf: "Bip001_L_Calf", foot: "Bip001_L_Foot" },
  { thigh: "Bip001_R_Thigh", calf: "Bip001_R_Calf", foot: "Bip001_R_Foot" },
] as const;

// Default foot-bone rest height (world units) until per-character calibration runs.
const DEFAULT_REST_OFFSET = 0.1;
const REST_OFFSET_MIN = 0.04;
const REST_OFFSET_MAX = 0.2;

export class FootIkRig {
  private root: THREE.Object3D;
  private pelvis: THREE.Object3D | null = null;
  private pelvisRest = new THREE.Vector3();
  private legs: Leg[] = [];
  private calibrated = false;
  private weight = 0;

  // Scratch objects reused every frame (no per-frame allocations).
  private _a = new THREE.Vector3();
  private _b = new THREE.Vector3();
  private _c = new THREE.Vector3();
  private _foot = new THREE.Vector3();
  private _target = new THREE.Vector3();
  private _axis = new THREE.Vector3();
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _pelvisWorld = new THREE.Vector3();
  private _desired = new THREE.Vector3();
  private _q = new THREE.Quaternion();
  private _bw = new THREE.Quaternion();
  private _pw = new THREE.Quaternion();

  constructor(root: THREE.Object3D) {
    this.root = root;
    const byName = new Map<string, THREE.Object3D>();
    root.traverse((n) => {
      if ((n as THREE.Bone).isBone) byName.set(n.name, n);
    });
    this.pelvis = byName.get("Bip001_Pelvis") ?? null;
    if (this.pelvis) this.pelvisRest.copy(this.pelvis.position);
    for (const set of BONE_NAMES) {
      const thigh = byName.get(set.thigh);
      const calf = byName.get(set.calf);
      const foot = byName.get(set.foot);
      if (thigh && calf && foot) {
        this.legs.push({ thigh, calf, foot, restOffset: DEFAULT_REST_OFFSET });
      }
    }
  }

  /** True once both leg chains + the pelvis bone were found in the skeleton. */
  get valid(): boolean {
    return this.pelvis !== null && this.legs.length === 2;
  }

  /**
   * Run one frame of foot planting. `active` should be true only while the character
   * is grounded and in normal locomotion (not jumping / climbing / dodging / on a
   * ladder) — the weight eases out smoothly when it goes false so feet never pop.
   */
  apply(raycastGround: GroundRay, active: boolean, dt: number, tune: FootIkTune): void {
    if (!this.valid) return;
    const pelvis = this.pelvis!;

    const target = active && tune.enabled ? 1 : 0;
    this.weight = dampWeight(this.weight, target, tune.weightRate, dt);
    // Fully eased out: leave the raw mixer pose untouched (and reset the pelvis).
    if (this.weight < 0.001) {
      this.weight = 0;
      pelvis.position.copy(this.pelvisRest);
      return;
    }

    // Make sure every bone matrix reflects the just-applied mixer pose (and the
    // body's current world transform) before we read world positions.
    this.root.updateWorldMatrix(true, true);
    pelvis.position.copy(this.pelvisRest);
    pelvis.updateWorldMatrix(false, true);

    // ── Pass 1: ground each foot, resolve the pelvis drop ──────────────────────
    const groundYs: (number | null)[] = [];
    const deltas: number[] = [];
    for (const leg of this.legs) {
      leg.foot.getWorldPosition(this._foot);
      const gy = raycastGround(this._foot.x, this._foot.y, this._foot.z);
      groundYs.push(gy);
      if (gy === null) continue;
      if (!this.calibrated) {
        leg.restOffset = THREE.MathUtils.clamp(
          this._foot.y - gy,
          REST_OFFSET_MIN,
          REST_OFFSET_MAX,
        );
      }
      let delta = gy + leg.restOffset - this._foot.y;
      delta = THREE.MathUtils.clamp(delta, -tune.maxStep, tune.maxStep);
      deltas.push(delta);
    }
    if (deltas.length > 0) this.calibrated = true;

    const drop = pelvisDrop(deltas, tune.maxPelvisDrop) * this.weight;
    if (drop !== 0) {
      pelvis.getWorldPosition(this._pelvisWorld);
      this._desired.copy(this._pelvisWorld).y += drop;
      pelvis.parent?.worldToLocal(this._desired);
      pelvis.position.copy(this._desired);
      this.root.updateWorldMatrix(false, true);
    }

    // ── Pass 2: two-bone IK each leg onto its ground contact ───────────────────
    for (let i = 0; i < this.legs.length; i++) {
      const gy = groundYs[i];
      if (gy === null) continue;
      const leg = this.legs[i];
      leg.foot.getWorldPosition(this._foot);

      // Blend the target between the current foot pos and the ground contact by weight.
      const targetY = THREE.MathUtils.lerp(
        this._foot.y,
        gy + leg.restOffset,
        this.weight,
      );
      this._target.set(this._foot.x, targetY, this._foot.z);
      this.solveLeg(leg, this._target);
    }
  }

  /** Analytic two-bone solve: set the knee bend for the clamped reach, then aim the thigh. */
  private solveLeg(leg: Leg, target: THREE.Vector3): void {
    const { thigh, calf, foot } = leg;
    thigh.getWorldPosition(this._a);
    calf.getWorldPosition(this._b);
    foot.getWorldPosition(this._c);

    const l1 = this._a.distanceTo(this._b);
    const l2 = this._b.distanceTo(this._c);
    if (l1 <= 1e-5 || l2 <= 1e-5) return;

    const curDist = this._a.distanceTo(this._c);
    const wantDist = clampReach(this._a.distanceTo(target), l1, l2, 0.02);
    const kneeNow = lawOfCosinesAngle(l1, l2, curDist);
    const kneeWant = solveTwoBoneAngles(l1, l2, wantDist).knee;

    // Bend axis = current knee-plane normal; fall back to a stable pole if straight.
    this._axis.copy(this._a).sub(this._b);
    this._v1.copy(this._c).sub(this._b);
    this._axis.cross(this._v1);
    if (this._axis.lengthSq() < 1e-8) {
      this._v2.copy(this._c).sub(this._a).normalize();
      this._axis.set(0, 0, 1).cross(this._v2);
      if (this._axis.lengthSq() < 1e-8) this._axis.set(1, 0, 0);
    }
    this._axis.normalize();

    // Rotate the calf to hit the wanted knee angle; if it diverged, flip the sign.
    const bend = kneeWant - kneeNow;
    this.rotateBoneWorld(calf, this._axis, bend);
    foot.getWorldPosition(this._foot);
    const after = this._a.distanceTo(this._foot);
    if (Math.abs(after - wantDist) > Math.abs(curDist - wantDist) + 1e-4) {
      this.rotateBoneWorld(calf, this._axis, -2 * bend);
    }

    // Aim the whole leg so the foot lands on the target (cross product gives the
    // correct rotation axis + sign — no ambiguity here).
    foot.getWorldPosition(this._foot);
    this._v1.copy(this._foot).sub(this._a);
    this._v2.copy(target).sub(this._a);
    if (this._v1.lengthSq() < 1e-8 || this._v2.lengthSq() < 1e-8) return;
    const ang = this._v1.angleTo(this._v2);
    if (ang < 1e-4) return;
    this._axis.copy(this._v1).cross(this._v2);
    if (this._axis.lengthSq() < 1e-8) return;
    this._axis.normalize();
    this.rotateBoneWorld(thigh, this._axis, ang);
  }

  /** Rotate a bone by `angle` about a WORLD-space axis, written back as a local quat. */
  private rotateBoneWorld(bone: THREE.Object3D, worldAxis: THREE.Vector3, angle: number): void {
    if (Math.abs(angle) < 1e-6) return;
    this._q.setFromAxisAngle(worldAxis, angle);
    bone.getWorldQuaternion(this._bw);
    this._bw.premultiply(this._q); // newWorld = q * oldWorld
    if (bone.parent) {
      bone.parent.getWorldQuaternion(this._pw);
      this._pw.invert();
      bone.quaternion.copy(this._pw).multiply(this._bw);
    } else {
      bone.quaternion.copy(this._bw);
    }
    bone.updateWorldMatrix(false, true);
  }
}
