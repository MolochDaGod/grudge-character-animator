// ── Foot IK applier (three.js) ───────────────────────────────────────────────
//
// Plants feet on the ground after the animation mixer poses the skeleton.
// Supports Bip001 race champions and mixamorig Heavy / WW2 soldier rigs.

import * as THREE from "three";
import {
  clampReach,
  dampWeight,
  lawOfCosinesAngle,
  pelvisDrop,
  solveTwoBoneAngles,
  type FootIkTune,
} from "./footIkMath";

export type GroundRay = (x: number, y: number, z: number) => number | null;

interface Leg {
  thigh: THREE.Object3D;
  calf: THREE.Object3D;
  foot: THREE.Object3D;
  restOffset: number;
}

interface LegBoneSet {
  pelvis: string;
  left: { thigh: string; calf: string; foot: string };
  right: { thigh: string; calf: string; foot: string };
}

const LEG_SETS: LegBoneSet[] = [
  {
    pelvis: "Bip001_Pelvis",
    left: { thigh: "Bip001_L_Thigh", calf: "Bip001_L_Calf", foot: "Bip001_L_Foot" },
    right: { thigh: "Bip001_R_Thigh", calf: "Bip001_R_Calf", foot: "Bip001_R_Foot" },
  },
  {
    pelvis: "mixamorigHips",
    left: {
      thigh: "mixamorigLeftUpLeg",
      calf: "mixamorigLeftLeg",
      foot: "mixamorigLeftFoot",
    },
    right: {
      thigh: "mixamorigRightUpLeg",
      calf: "mixamorigRightLeg",
      foot: "mixamorigRightFoot",
    },
  },
];

const DEFAULT_REST_OFFSET = 0.1;
const REST_OFFSET_MIN = 0.04;
const REST_OFFSET_MAX = 0.2;

function resolveLegChain(
  byName: Map<string, THREE.Object3D>,
  names: { thigh: string; calf: string; foot: string },
): Leg | null {
  const thigh = byName.get(names.thigh);
  const calf = byName.get(names.calf);
  const foot = byName.get(names.foot);
  if (!thigh || !calf || !foot) return null;
  return { thigh, calf, foot, restOffset: DEFAULT_REST_OFFSET };
}

export class FootIkRig {
  private root: THREE.Object3D;
  private pelvis: THREE.Object3D | null = null;
  private pelvisRest = new THREE.Vector3();
  private legs: Leg[] = [];
  private calibrated = false;
  private weight = 0;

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

    for (const set of LEG_SETS) {
      const pelvis = byName.get(set.pelvis) ?? null;
      const left = resolveLegChain(byName, set.left);
      const right = resolveLegChain(byName, set.right);
      if (pelvis && left && right) {
        this.pelvis = pelvis;
        this.pelvisRest.copy(pelvis.position);
        this.legs = [left, right];
        break;
      }
    }
  }

  get valid(): boolean {
    return this.pelvis !== null && this.legs.length === 2;
  }

  apply(raycastGround: GroundRay, active: boolean, dt: number, tune: FootIkTune): void {
    if (!this.valid) return;
    const pelvis = this.pelvis!;

    const target = active && tune.enabled ? 1 : 0;
    this.weight = dampWeight(this.weight, target, tune.weightRate, dt);
    if (this.weight < 0.001) {
      this.weight = 0;
      pelvis.position.copy(this.pelvisRest);
      return;
    }

    this.root.updateWorldMatrix(true, true);
    pelvis.position.copy(this.pelvisRest);
    pelvis.updateWorldMatrix(false, true);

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

    for (let i = 0; i < this.legs.length; i++) {
      const gy = groundYs[i];
      if (gy === null) continue;
      const leg = this.legs[i];
      leg.foot.getWorldPosition(this._foot);
      const targetY = THREE.MathUtils.lerp(
        this._foot.y,
        gy + leg.restOffset,
        this.weight,
      );
      this._target.set(this._foot.x, targetY, this._foot.z);
      this.solveLeg(leg, this._target);
    }
  }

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

    this._axis.copy(this._a).sub(this._b);
    this._v1.copy(this._c).sub(this._b);
    this._axis.cross(this._v1);
    if (this._axis.lengthSq() < 1e-8) {
      this._v2.copy(this._c).sub(this._a).normalize();
      this._axis.set(0, 0, 1).cross(this._v2);
      if (this._axis.lengthSq() < 1e-8) this._axis.set(1, 0, 0);
    }
    this._axis.normalize();

    const bend = kneeWant - kneeNow;
    this.rotateBoneWorld(calf, this._axis, bend);
    foot.getWorldPosition(this._foot);
    const after = this._a.distanceTo(this._foot);
    if (Math.abs(after - wantDist) > Math.abs(curDist - wantDist) + 1e-4) {
      this.rotateBoneWorld(calf, this._axis, -2 * bend);
    }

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