import * as THREE from "three";

export declare class AnimationRetargeting {
  static BindPoseModes: { DEFAULT: 0; CURRENT: 1 };

  boneMap: {
    idxMap: Int16Array;
    nameMap: Record<string, string>;
  };

  constructor(
    srcSkeleton: THREE.Skeleton | THREE.Object3D,
    trgSkeleton: THREE.Skeleton | THREE.Object3D,
    options?: {
      srcPoseMode?: 0 | 1;
      trgPoseMode?: 0 | 1;
      srcEmbedWorldTransforms?: boolean;
      trgEmbedWorldTransforms?: boolean;
      boneNameMap?: Record<string, string> | null;
    }
  );

  retargetAnimation(anim: THREE.AnimationClip): THREE.AnimationClip;
  retargetPose(): void;
}

export declare function findIndexOfBoneByName(
  skeleton: THREE.Skeleton,
  name: string
): number;

export declare function forceBindPoseQuats(
  skeleton: THREE.Skeleton,
  skipRoot?: boolean
): void;
