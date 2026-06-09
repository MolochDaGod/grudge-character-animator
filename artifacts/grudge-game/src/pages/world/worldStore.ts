import * as THREE from "three";
import type { RapierRigidBody } from "@react-three/rapier";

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

/** Dodge/evade direction relative to the camera-aligned movement basis. */
export type DodgeDir = "f" | "b" | "l" | "r";

/**
 * One-shot dodge request (HUD buttons / dodge key). `token` bumps per request so
 * GameCharacter detects a NEW one in its frame loop; `dir` picks the directional
 * roll clip + the world-space impulse applied for a short window. Buffered through
 * the AnimationDirector for a responsive feel.
 */
export const dodge = { dir: null as DodgeDir | null, token: 0 };

export function requestDodge(dir: DodgeDir): void {
  dodge.dir = dir;
  dodge.token++;
}

/**
 * One-shot weapon-skill cast (HUD skill buttons / skill keys). `rel` is the baked
 * clip path (no `.json`) for the skill's animation; `token` bumps per cast so the
 * frame loop fires it once. Routed through the director's predictive one-shot
 * buffer so chained casts feel snappy.
 */
export const skillCast = { rel: null as string | null, token: 0 };

export function requestSkill(rel: string): void {
  skillCast.rel = rel;
  skillCast.token++;
}

/**
 * One-shot jump request (Space / HUD button). Consumed by GameCharacter, which
 * only honours it when the capsule is grounded (a downward ray-cast). Applied as
 * an upward velocity so the existing gravity handles the fall arc.
 */
export const jump = { requested: false };

export function requestJump(): void {
  jump.requested = true;
}

/**
 * Generic impulse applied to the PLAYER body (self-lunge / leap / launch). `vec`
 * is a world-space impulse; `token` bumps per request so GameCharacter applies it
 * once in its frame loop via `body.applyImpulse`.
 */
export const playerImpulse = new THREE.Vector3();
export const playerImpulseReq = { token: 0 };

export function applyPlayerImpulse(x: number, y: number, z: number): void {
  playerImpulse.set(x, y, z);
  playerImpulseReq.token++;
}

/**
 * Force-blast ability — shoves nearby dynamic props away (`push`) or drags them
 * toward the player (`pull`). GameCharacter consumes the token, walks the prop
 * registry, and applies a falloff-scaled impulse to each body within range.
 */
export type ForceMode = "push" | "pull";
export const forceBlast = { mode: "push" as ForceMode, token: 0 };

export function requestForceBlast(mode: ForceMode): void {
  forceBlast.mode = mode;
  forceBlast.token++;
}

/**
 * Registry of dynamic physics props (crates/boulders) the force-blast can act on.
 * Each prop registers its Rapier body on mount and removes it on unmount, so the
 * blast logic can iterate live bodies without React wiring.
 */
const propBodies = new Set<RapierRigidBody>();

export function registerProp(body: RapierRigidBody): void {
  propBodies.add(body);
}

export function unregisterProp(body: RapierRigidBody): void {
  propBodies.delete(body);
}

export function getPropBodies(): RapierRigidBody[] {
  return [...propBodies];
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
  jump.requested = false;
  playerImpulse.set(0, 0, 0);
  playerImpulseReq.token++;
  forceBlast.token++;
  preview.rel = null;
  preview.loop = false;
  preview.token++;
  dodge.dir = null;
  dodge.token++;
  skillCast.rel = null;
  skillCast.token++;
  playerPos.set(0, 0, 0);
}
