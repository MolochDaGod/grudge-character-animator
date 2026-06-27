// Bip001 → mixamorig bone rename map (duplicated from
// artifacts/character-viewer/src/types/boneMap.ts). FBXLoader sanitises Bip001
// spaces to underscores and strips the colon from mixamorig node names.

import type * as THREE from "three";

export const BIP_TO_MIXAMO: Record<string, string> = {
  Bip001_Pelvis: "mixamorigHips",
  Bip001_Spine: "mixamorigSpine",
  Bip001_Neck: "mixamorigNeck",
  Bip001_Head: "mixamorigHead",
  Bip001_L_Clavicle: "mixamorigLeftShoulder",
  Bip001_L_UpperArm: "mixamorigLeftArm",
  Bip001_L_Forearm: "mixamorigLeftForeArm",
  Bip001_L_Hand: "mixamorigLeftHand",
  Bip001_R_Clavicle: "mixamorigRightShoulder",
  Bip001_R_UpperArm: "mixamorigRightArm",
  Bip001_R_Forearm: "mixamorigRightForeArm",
  Bip001_R_Hand: "mixamorigRightHand",
  Bip001_L_Thigh: "mixamorigLeftUpLeg",
  Bip001_L_Calf: "mixamorigLeftLeg",
  Bip001_L_Foot: "mixamorigLeftFoot",
  Bip001_L_Toe0: "mixamorigLeftToeBase",
  Bip001_R_Thigh: "mixamorigRightUpLeg",
  Bip001_R_Calf: "mixamorigRightLeg",
  Bip001_R_Foot: "mixamorigRightFoot",
  Bip001_R_Toe0: "mixamorigRightToeBase",
};

/** Rename a Bip001 skeleton to mixamorig names so Heavy clips can bind. */
export function renameBipToMixamo(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mapped = BIP_TO_MIXAMO[node.name];
    if (mapped) node.name = mapped;
  });
}