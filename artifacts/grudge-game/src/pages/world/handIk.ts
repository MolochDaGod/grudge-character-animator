// ── Hand / arm IK for ledge vaults ───────────────────────────────────────────
//
// After the mixer poses the skeleton, pull each hand toward a world-space
// target (top edge of a building / cliff / kit solid) via analytic two-bone
// arm IK. Cosmetic only — never touches the Rapier capsule.
//
// Bone chain (Bip001, same names across Grudge-6 races):
//   UpperArm → Forearm → Hand

import * as THREE from "three";
import { clampReach, dampWeight, lawOfCosinesAngle, solveTwoBoneAngles } from "./footIkMath";

export interface HandTarget {
  x: number;
  y: number;
  z: number;
}

interface Arm {
  upper: THREE.Object3D;
  lower: THREE.Object3D;
  hand: THREE.Object3D;
}

const ARM_NAMES = [
  {
    upper: "Bip001_L_UpperArm",
    lower: "Bip001_L_Forearm",
    hand: "Bip001_L_Hand",
    // Mixamo / alternate exports
    upperAlt: ["mixamorigLeftArm", "LeftArm", "Bip001 L UpperArm"],
    lowerAlt: ["mixamorigLeftForeArm", "LeftForeArm", "Bip001 L Forearm"],
    handAlt: ["mixamorigLeftHand", "LeftHand", "Bip001 L Hand"],
  },
  {
    upper: "Bip001_R_UpperArm",
    lower: "Bip001_R_Forearm",
    hand: "Bip001_R_Hand",
    upperAlt: ["mixamorigRightArm", "RightArm", "Bip001 R UpperArm"],
    lowerAlt: ["mixamorigRightForeArm", "RightForeArm", "Bip001 R Forearm"],
    handAlt: ["mixamorigRightHand", "RightHand", "Bip001 R Hand"],
  },
] as const;

const REACH_MARGIN = 0.02;
const WEIGHT_RATE = 14;

function pickBone(
  byName: Map<string, THREE.Object3D>,
  primary: string,
  alts: readonly string[],
): THREE.Object3D | null {
  const hit = byName.get(primary);
  if (hit) return hit;
  for (const a of alts) {
    const b = byName.get(a);
    if (b) return b;
  }
  // Case-insensitive fallback for underscore/space variants.
  const lower = primary.toLowerCase().replace(/[\s_]/g, "");
  for (const [k, v] of byName) {
    if (k.toLowerCase().replace(/[\s_]/g, "") === lower) return v;
  }
  return null;
}

export class HandIkRig {
  private root: THREE.Object3D;
  private arms: Arm[] = [];
  private weight = 0;

  private _a = new THREE.Vector3();
  private _b = new THREE.Vector3();
  private _c = new THREE.Vector3();
  private _hand = new THREE.Vector3();
  private _target = new THREE.Vector3();
  private _axis = new THREE.Vector3();
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _q = new THREE.Quaternion();
  private _bw = new THREE.Quaternion();
  private _pw = new THREE.Quaternion();

  constructor(root: THREE.Object3D) {
    this.root = root;
    const byName = new Map<string, THREE.Object3D>();
    root.traverse((n) => {
      if ((n as THREE.Bone).isBone) byName.set(n.name, n);
    });
    for (const set of ARM_NAMES) {
      const upper = pickBone(byName, set.upper, set.upperAlt);
      const lower = pickBone(byName, set.lower, set.lowerAlt);
      const hand = pickBone(byName, set.hand, set.handAlt);
      if (upper && lower && hand) this.arms.push({ upper, lower, hand });
    }
  }

  get valid(): boolean {
    return this.arms.length >= 1;
  }

  /**
   * Pull hands toward world targets. `activeWeight` 0..1 (from vault progress);
   * when 0 the mixer pose is left alone after a short ease-out.
   */
  apply(
    left: HandTarget | null,
    right: HandTarget | null,
    activeWeight: number,
    dt: number,
  ): void {
    if (!this.valid) return;
    const want = Math.min(1, Math.max(0, activeWeight));
    this.weight = dampWeight(this.weight, want, WEIGHT_RATE, dt);
    if (this.weight < 0.001) {
      this.weight = 0;
      return;
    }

    this.root.updateWorldMatrix(true, true);

    // arms[0] = left, arms[1] = right when both resolved.
    const targets: (HandTarget | null)[] = [left, right];
    for (let i = 0; i < this.arms.length; i++) {
      const t = targets[i] ?? targets[1 - i] ?? null;
      if (!t) continue;
      const arm = this.arms[i]!;
      arm.hand.getWorldPosition(this._hand);
      this._target.set(
        THREE.MathUtils.lerp(this._hand.x, t.x, this.weight),
        THREE.MathUtils.lerp(this._hand.y, t.y, this.weight),
        THREE.MathUtils.lerp(this._hand.z, t.z, this.weight),
      );
      this.solveArm(arm, this._target);
    }
  }

  private solveArm(arm: Arm, target: THREE.Vector3): void {
    const { upper, lower, hand } = arm;
    upper.getWorldPosition(this._a);
    lower.getWorldPosition(this._b);
    hand.getWorldPosition(this._c);

    const l1 = this._a.distanceTo(this._b);
    const l2 = this._b.distanceTo(this._c);
    if (l1 <= 1e-5 || l2 <= 1e-5) return;

    const curDist = this._a.distanceTo(this._c);
    const wantDist = clampReach(this._a.distanceTo(target), l1, l2, REACH_MARGIN);
    const elbowNow = lawOfCosinesAngle(l1, l2, curDist);
    const elbowWant = solveTwoBoneAngles(l1, l2, wantDist).knee;

    this._axis.copy(this._a).sub(this._b);
    this._v1.copy(this._c).sub(this._b);
    this._axis.cross(this._v1);
    if (this._axis.lengthSq() < 1e-8) {
      this._v2.copy(this._c).sub(this._a).normalize();
      this._axis.set(0, 0, 1).cross(this._v2);
      if (this._axis.lengthSq() < 1e-8) this._axis.set(1, 0, 0);
    }
    this._axis.normalize();

    const bend = elbowWant - elbowNow;
    this.rotateBoneWorld(lower, this._axis, bend);
    hand.getWorldPosition(this._hand);
    const after = this._a.distanceTo(this._hand);
    if (Math.abs(after - wantDist) > Math.abs(curDist - wantDist) + 1e-4) {
      this.rotateBoneWorld(lower, this._axis, -2 * bend);
    }

    hand.getWorldPosition(this._hand);
    this._v1.copy(this._hand).sub(this._a);
    this._v2.copy(target).sub(this._a);
    if (this._v1.lengthSq() < 1e-8 || this._v2.lengthSq() < 1e-8) return;
    const ang = this._v1.angleTo(this._v2);
    if (ang < 1e-4) return;
    this._axis.copy(this._v1).cross(this._v2);
    if (this._axis.lengthSq() < 1e-8) return;
    this._axis.normalize();
    this.rotateBoneWorld(upper, this._axis, ang);
  }

  private rotateBoneWorld(bone: THREE.Object3D, worldAxis: THREE.Vector3, angle: number): void {
    if (Math.abs(angle) < 1e-6) return;
    this._q.setFromAxisAngle(worldAxis, angle);
    bone.getWorldQuaternion(this._bw);
    this._bw.premultiply(this._q);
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
