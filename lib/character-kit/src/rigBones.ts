// Resolve hand / arm / hip bones for either Bip001 race champions or mixamorig rigs.

import type * as THREE from "three";
import { findHandBone } from "./skeleton";
import { findBoneBySuffix } from "./twoBoneIk";

export interface RigBones {
  rightHand: THREE.Object3D | null;
  rightArm: THREE.Object3D | null;
  rightForeArm: THREE.Object3D | null;
  leftArm: THREE.Object3D | null;
  leftForeArm: THREE.Object3D | null;
  leftHand: THREE.Object3D | null;
  hips: THREE.Object3D | null;
  spine: THREE.Object3D | null;
  spine1: THREE.Object3D | null;
  spine2: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  rightClavicle: THREE.Object3D | null;
}

function findNamedBone(root: THREE.Object3D, name: string): THREE.Object3D | null {
  let hit: THREE.Object3D | null = null;
  root.traverse((node) => {
    if (!hit && node.name === name) hit = node;
  });
  return hit;
}

/** Bind controller IK / weapon attach to Bip001 or mixamorig skeletons. */
export function resolveRigBones(root: THREE.Object3D): RigBones {
  const pelvis = findNamedBone(root, "Bip001_Pelvis");
  const hips =
    pelvis ??
    findBoneBySuffix(root, "Hips") ??
    findBoneBySuffix(root, "Pelvis") ??
    null;

  const rightHand = findHandBone(root, "R");
  const leftHand = findHandBone(root, "L");

  const rightArm =
    findNamedBone(root, "Bip001_R_UpperArm") ??
    findBoneBySuffix(root, "RightArm") ??
    null;
  const rightForeArm =
    findNamedBone(root, "Bip001_R_Forearm") ??
    findBoneBySuffix(root, "RightForeArm") ??
    null;
  const leftArm =
    findNamedBone(root, "Bip001_L_UpperArm") ??
    findBoneBySuffix(root, "LeftArm") ??
    null;
  const leftForeArm =
    findNamedBone(root, "Bip001_L_Forearm") ??
    findBoneBySuffix(root, "LeftForeArm") ??
    null;

  const spine =
    findNamedBone(root, "Bip001_Spine") ??
    findBoneBySuffix(root, "Spine") ??
    null;
  const spine1 =
    findNamedBone(root, "Bip001_Spine1") ??
    findBoneBySuffix(root, "Spine1") ??
    null;
  const spine2 =
    findNamedBone(root, "Bip001_Spine2") ??
    findBoneBySuffix(root, "Spine2") ??
    null;
  const neck =
    findNamedBone(root, "Bip001_Neck") ??
    findBoneBySuffix(root, "Neck") ??
    null;
  const rightClavicle =
    findNamedBone(root, "Bip001_R_Clavicle") ??
    findBoneBySuffix(root, "RightShoulder") ??
    null;

  return {
    rightHand,
    rightArm,
    rightForeArm,
    leftArm,
    leftForeArm,
    leftHand,
    hips,
    spine,
    spine1,
    spine2,
    neck,
    rightClavicle,
  };
}