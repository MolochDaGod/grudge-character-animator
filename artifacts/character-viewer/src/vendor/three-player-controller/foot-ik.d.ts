/**
 * Minimal types for vendored three-player-controller FootIK.
 * @see https://github.com/hh-hang/three-player-controller
 */
import type {
  AnimationAction,
  AnimationClip,
  Bone,
  Line3,
  Mesh,
  Object3D,
  Scene,
} from "three";

export type BoneRef = Bone | string;
export type FootIKSide = "left" | "right";

export type FootIKLegBoneConfig = {
  upper?: BoneRef;
  lower?: BoneRef;
  foot?: BoneRef;
  toe?: BoneRef;
};

export type FootIKSkeletonConfig = {
  hips?: BoneRef;
  legs?: {
    left?: FootIKLegBoneConfig;
    right?: FootIKLegBoneConfig;
  };
};

export type FootIKOptions = {
  skeleton?: FootIKSkeletonConfig;
  debug?: boolean;
  soleSampleDebug?: boolean;
  enabled?: boolean;
  maxPelvisDrop?: number;
  soleHalfWidth?: number;
  soleToeExtend?: number;
  soleHeelExtend?: number;
  soleSkinThickness?: number;
  footAlignWeight?: number;
  maxFootTilt?: number;
  minKneeBend?: number;
  maxKneeBend?: number;
  moveLiftThreshold?: number;
  maxMeshStepDrop?: number;
  maxMeshStepRaise?: number;
  meshStepCoplanarThreshold?: number;
  footPhaseSampleCount?: number;
  footPhaseGroundThreshold?: number;
  footPhaseMinContactRatio?: number;
  footPhaseSpeedSlack?: number;
};

export type FootIKPlayer = {
  scene: Scene;
  collider: Object3D | null;
  playerCapsule: Mesh & {
    capsuleInfo?: { radius: number; segment: Line3 };
  };
  playerModel: Object3D | null;
  playerIsOnGround: boolean;
  isFlying?: boolean;
  playerModelConfig: {
    scale: number;
    walkAnim: string;
    runAnim: string;
    leftWalkAnim?: string;
    rightWalkAnim?: string;
    backwardAnim?: string;
  };
  animation: {
    clips: AnimationClip[];
    state?: AnimationAction;
  };
};

export declare class FootIK {
  readonly name: "foot-ik";
  constructor(options?: FootIKOptions);
  onAttach(player: FootIKPlayer): void;
  onDetach(): void;
  onBeforeAnimationUpdate(delta: number): void;
  onAfterAnimationUpdate(delta: number): void;
  onPlayerModelChange(): void;
  dispose(): void;
  setEnabled(enabled: boolean): void;
  setDebugEnabled(enabled: boolean): void;
  setSoleSampleDebugEnabled(enabled: boolean): void;
  getOptions(): Required<Omit<FootIKOptions, "skeleton">>;
  configure(options: Partial<FootIKOptions>): void;
  getFootPhaseDebugText(side: FootIKSide): string;
}
