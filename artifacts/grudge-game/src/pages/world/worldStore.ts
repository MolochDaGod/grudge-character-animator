import * as THREE from "three";

// Mutable frame-loop singletons. These are intentionally NOT React state: they
// are read/written every frame inside useFrame, where triggering React renders
// would be wasteful and janky. HUD buttons and the keyboard hook mutate them;
// GameCharacter and CameraRig read them. Picker selections (race/class/camera
// mode) DO live in React state in WorldPage — only the high-frequency input does.

export interface MoveInput {
  fwd: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
}

export interface CamHold {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  zin: boolean;
  zout: boolean;
}

/** Discrete movement intent (WASD + on-screen D-pad). `sprint` = Shift held. */
export const moveInput: MoveInput = { fwd: false, back: false, left: false, right: false, sprint: false };

/** Held camera nudge intent (on-screen camera buttons). */
export const camHold: CamHold = {
  left: false,
  right: false,
  up: false,
  down: false,
  zin: false,
  zout: false,
};

/** User camera offsets, integrated each frame from camHold and added to the
 *  active mode's base orbit/height/distance. yaw also drives movement heading. */
export const camState = { yaw: 0, height: 0, dist: 0 };

/** Player world position, written by GameCharacter, read by CameraRig. */
export const playerPos = new THREE.Vector3(0, 0, 0);

/** One-shot attack request (HUD button / Space), consumed by GameCharacter. */
export const attack = { requested: false };

export function requestAttack(): void {
  attack.requested = true;
}

/** Reset all transient world input — call on unmount so a remount starts clean. */
export function resetWorldInput(): void {
  moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = moveInput.sprint = false;
  camHold.left = camHold.right = camHold.up = camHold.down = camHold.zin = camHold.zout = false;
  camState.yaw = 0;
  camState.height = 0;
  camState.dist = 0;
  attack.requested = false;
  playerPos.set(0, 0, 0);
}
