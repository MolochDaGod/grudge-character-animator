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

/**
 * In-world animation preview request (the HUD anim-test panel). `token` bumps on
 * every request so GameCharacter can detect a NEW one in its frame loop without
 * React. `rel` is a baked clip path (no `.json`) to play on the live character,
 * or null to return to locomotion. Loop clips hold until the player moves; one-
 * shots return to locomotion when they finish.
 */
export const preview = { rel: null as string | null, loop: false, token: 0 };

export function requestPreview(rel: string, loop: boolean): void {
  preview.rel = rel;
  preview.loop = loop;
  preview.token++;
}

export function clearPreview(): void {
  preview.rel = null;
  preview.loop = false;
  preview.token++;
}

/**
 * Hat-trial config (modular-gear proof). Attaches the optimized Meshy hat GLB to
 * the live character's `Bip001_Head` bone, auto-scaled to the head mesh. The
 * tunables (scale multiplier + height/forward/yaw nudges, in world units/radians)
 * let us dial placement in by eye since WebGL can't be verified headlessly. Like
 * `preview`, `token` bumps on every change so GameCharacter reacts in its frame
 * loop without triggering React. Persisted by WorldPage (localStorage).
 */
export const hat = { on: false, scale: 1, height: 0, forward: 0, yaw: 0, token: 0 };

export function setHat(patch: Partial<Omit<typeof hat, "token">>): void {
  Object.assign(hat, patch);
  hat.token++;
}

/** Reset all transient world input — call on unmount so a remount starts clean. */
export function resetWorldInput(): void {
  moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = moveInput.sprint = false;
  camHold.left = camHold.right = camHold.up = camHold.down = camHold.zin = camHold.zout = false;
  camState.yaw = 0;
  camState.height = 0;
  camState.dist = 0;
  attack.requested = false;
  preview.rel = null;
  preview.loop = false;
  preview.token++;
  playerPos.set(0, 0, 0);
}
