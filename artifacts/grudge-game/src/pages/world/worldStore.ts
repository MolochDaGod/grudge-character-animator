import * as THREE from "three";
import type { RapierRigidBody } from "@react-three/rapier";
import { FOOT_IK, FOOT_IK_BOUNDS, type FootIkTune } from "./footIkMath";
import type { SkillVfxConfig } from "./skillVfx";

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
  /** Toggled with Shift (latched until pressed again). */
  sprint: boolean;
  /** Toggled with Ctrl (latched until pressed again). */
  crouch: boolean;
}

export interface CamHold {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  zin: boolean;
  zout: boolean;
}

/** Discrete movement intent (WASD + on-screen D-pad). Sprint/crouch are toggles. */
export const moveInput: MoveInput = {
  fwd: false,
  back: false,
  left: false,
  right: false,
  sprint: false,
  crouch: false,
};

/** Held modifier keys (Alt = sprint-slide trigger while sprinting). */
export const modifier = { alt: false };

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

/**
 * Combat aim state (Danger Room parity).
 * - `focusEnabled` — RMB tap toggle: hard focus / strafe lock (sticky).
 * - `rmb` — RMB held: orbit camera + strafe body lock while held.
 * Set by CameraRig; read by GameCharacter, reticles, and CombatHud each frame.
 */
export const aim = {
  rmb: false,
  focusEnabled: false,
  hitMarker: 0,
  token: 0,
};

const combatHudListeners = new Set<() => void>();

export function subscribeCombatHud(onStoreChange: () => void): () => void {
  combatHudListeners.add(onStoreChange);
  return () => combatHudListeners.delete(onStoreChange);
}

function bumpCombatHud(): void {
  aim.token++;
  for (const fn of combatHudListeners) fn();
}

/** RMB tap toggle — Danger Room hard focus / strafe lock. */
export function toggleFocusMode(): void {
  aim.focusEnabled = !aim.focusEnabled;
  bumpCombatHud();
}

export function pulseHitMarker(): void {
  aim.hitMarker++;
  bumpCombatHud();
}

/** True when body should face camera-forward (strafe lock). */
export function isStrafeLock(): boolean {
  return aim.focusEnabled || aim.rmb;
}

/** Chest-height aim point for casts — soft-lock target or camera-forward. */
export function resolveAimPoint(out = new THREE.Vector3()): THREE.Vector3 {
  const lock = softLockTargetPos();
  if (lock) return out.set(lock.x, lock.y + 1.1, lock.z);
  const yaw = camState.yaw;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  return out.set(playerPos.x + fx * 3.2, playerPos.y + 1.2, playerPos.z + fz * 3.2);
}

/**
 * Hold-to-block (KeyF / LT by default). While active, one-handed mainhands with a
 * SHIELD or TOME off-hand swap hotbar slots 2 & 3 to the off-hand's abilities.
 * GameCharacter reads `active` for the block pose overlay.
 */
export const blockHold = { active: false };

const blockHoldListeners = new Set<() => void>();

export function getBlockHold(): boolean {
  return blockHold.active;
}

export function subscribeBlockHold(onStoreChange: () => void): () => void {
  blockHoldListeners.add(onStoreChange);
  return () => blockHoldListeners.delete(onStoreChange);
}

export function setBlockHold(active: boolean): void {
  if (blockHold.active === active) return;
  blockHold.active = active;
  for (const fn of blockHoldListeners) fn();
}

/**
 * Wall cover / sneak (Left Ctrl near walls or fences).
 * - Toggle Ctrl: enter when a cover face is in range; exit when already in cover.
 * - Skill cast exits cover; RMB focus toggle does NOT (corner peeks).
 * - A/D while covered = cover_sneak_l / cover_sneak_r peeks.
 */
export const coverState = {
  /** True while back-to-wall cover is active. */
  active: false,
  /** True when latched to a real wall/fence face (vs free crouch). */
  hasWall: false,
  /** Edge-toggle request (Left Ctrl). GameCharacter consumes via token. */
  token: 0,
  /** Outward wall normal (XZ) while covered. */
  nx: 0,
  nz: 1,
  /** Facing yaw while covered (look away from wall into open space). */
  faceYaw: 0,
};

export function requestCoverToggle(): void {
  coverState.token++;
}

export function setCoverActive(
  active: boolean,
  wall?: { nx: number; nz: number; faceYaw: number; hasWall?: boolean },
): void {
  coverState.active = active;
  if (active && wall) {
    coverState.nx = wall.nx;
    coverState.nz = wall.nz;
    coverState.faceYaw = wall.faceYaw;
    coverState.hasWall = wall.hasWall !== false;
  }
  if (!active) {
    coverState.nx = 0;
    coverState.nz = 1;
    coverState.hasWall = false;
  }
}

export function isInCover(): boolean {
  return coverState.active;
}

/** Player world position, written by GameCharacter, read by CameraRig. */
export const playerPos = new THREE.Vector3(0, 0, 0);

/** One-shot attack request (HUD button / Space), consumed by GameCharacter. */
export const attack = { requested: false };

export function requestAttack(): void {
  attack.requested = true;
}

/** One-shot heavy / melee (middle mouse), consumed by GameCharacter. */
export const heavyAttack = { requested: false };

export function requestHeavyAttack(): void {
  heavyAttack.requested = true;
}

/**
 * Sprint slide request (Left Alt while sprinting). `token` bumps per request;
 * GameCharacter honours it when grounded + moving + sprinting. Uses complete
 * `slide_start` clip held at t≈1s; travel from entry speed, slope, gravity.
 */
export const slide = { token: 0 };

export function requestSlide(): void {
  slide.token++;
}

// ── Soft-lock (Tab target) ─────────────────────────────────────────────────────
export interface SoftLockTarget {
  id: number;
  /** Live world position — refreshed by the registrant each frame. */
  getPosition: () => { x: number; y: number; z: number };
}

const softLockTargets = new Map<number, SoftLockTarget>();
const softLockListeners = new Set<() => void>();

export const softLock = {
  active: false,
  targetId: null as number | null,
  token: 0,
};

export function registerSoftLockTarget(id: number, getPosition: () => { x: number; y: number; z: number }): void {
  softLockTargets.set(id, { id, getPosition });
}

export function unregisterSoftLockTarget(id: number): void {
  softLockTargets.delete(id);
  if (softLock.targetId === id) {
    softLock.active = false;
    softLock.targetId = null;
    softLock.token++;
    for (const fn of softLockListeners) fn();
  }
}

export function subscribeSoftLock(onStoreChange: () => void): () => void {
  softLockListeners.add(onStoreChange);
  return () => softLockListeners.delete(onStoreChange);
}

/** World position of the active soft-lock target, or null. */
export function softLockTargetPos(): { x: number; y: number; z: number } | null {
  if (!softLock.active || softLock.targetId == null) return null;
  return softLockTargets.get(softLock.targetId)?.getPosition() ?? null;
}

const SOFT_LOCK_RANGE = 22;
const SOFT_LOCK_CONE = Math.cos((55 * Math.PI) / 180);

/**
 * Cycle soft-lock: off → nearest in cone → next in cone → off.
 * Uses camera yaw from camState and playerPos for selection.
 */
/** LMB raycast pick — activate soft-lock on a registered hostile target. */
export function pickSoftLockTarget(id: number | null): void {
  if (id == null || !softLockTargets.has(id)) {
    softLock.active = false;
    softLock.targetId = null;
  } else {
    softLock.active = true;
    softLock.targetId = id;
  }
  softLock.token++;
  for (const fn of softLockListeners) fn();
  bumpCombatHud();
}

export function cycleSoftLock(): void {
  const px = playerPos.x;
  const py = playerPos.y;
  const pz = playerPos.z;
  const yaw = camState.yaw;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);

  const candidates: { id: number; dist: number; dot: number }[] = [];
  for (const t of softLockTargets.values()) {
    const pos = t.getPosition();
    const dx = pos.x - px;
    const dy = pos.y - py;
    const dz = pos.z - pz;
    const dist = Math.hypot(dx, dz);
    if (dist > SOFT_LOCK_RANGE || dist < 0.4) continue;
    const dot = (dx * fx + dz * fz) / (dist || 1);
    if (dot < SOFT_LOCK_CONE) continue;
    candidates.push({ id: t.id, dist, dot });
  }
  candidates.sort((a, b) => b.dot - a.dot || a.dist - b.dist);

  if (candidates.length === 0) {
    softLock.active = false;
    softLock.targetId = null;
    softLock.token++;
    for (const fn of softLockListeners) fn();
    return;
  }

  if (!softLock.active) {
    softLock.active = true;
    softLock.targetId = candidates[0]!.id;
    softLock.token++;
    for (const fn of softLockListeners) fn();
    return;
  }

  const idx = candidates.findIndex((c) => c.id === softLock.targetId);
  const next = idx < 0 || idx >= candidates.length - 1 ? null : candidates[idx + 1]!;
  if (!next) {
    softLock.active = false;
    softLock.targetId = null;
  } else {
    softLock.targetId = next.id;
  }
  softLock.token++;
  for (const fn of softLockListeners) fn();
}

/** Dodge/evade direction relative to the camera-aligned movement basis. */
export type DodgeDir = "f" | "b" | "l" | "r";

/**
 * One-shot *active roll* request (HUD buttons / roll key). `token` bumps per
 * request so GameCharacter detects a NEW one; `dir` picks the directional roll
 * clip + a short world-space impulse. This is the button-bound evade.
 *
 * Passive dodge (combat miss) uses `requestPassiveDodge` — a different clip and
 * no button binding.
 */
export const dodge = { dir: null as DodgeDir | null, token: 0 };

export function requestDodge(dir: DodgeDir): void {
  dodge.dir = dir;
  dodge.token++;
}

/**
 * Passive dodge proc — plays the ~2.2s dodge clip when an attack is fully
 * evaded/missed. No physics impulse, no keybind. `token` edge-triggers
 * GameCharacter once per proc.
 */
export const passiveDodge = { token: 0 };

export function requestPassiveDodge(): void {
  passiveDodge.token++;
}

/**
 * Aerial evade (air dodge) — Key G. Plays last 1.8s of `aerial_evade` with
 * 1.5s invulnerability (attacks/projectiles pass through). Edge-triggered.
 */
export const aerialEvadeReq = { token: 0 };

export function requestAerialEvade(): void {
  aerialEvadeReq.token++;
}

/**
 * Live player "avoid" state driven by GameCharacter during aerial evade.
 * `active` = full invuln (attacks/projectiles pass through).
 * `blend` = 0..1 transition weight (0.1s enter/exit ramps).
 */
export const playerAvoid = {
  active: false,
  blend: 0,
};

export function setPlayerAvoid(active: boolean, blend = active ? 1 : 0): void {
  playerAvoid.active = active;
  playerAvoid.blend = Math.min(1, Math.max(0, blend));
}

/** True while the player is fully intangible (air dodge invuln window). */
export function isPlayerIntangible(): boolean {
  return playerAvoid.active;
}

/**
 * One-shot weapon-skill cast (HUD skill buttons / skill keys). `rel` is the baked
 * clip path (no `.json`) for the skill's animation; `token` bumps per cast so the
 * frame loop fires it once. Routed through the director's predictive one-shot
 * buffer so chained casts feel snappy.
 */
export const skillCast = {
  rel: null as string | null,
  token: 0,
  vfx: true,
  /**
   * The weapon-skill id this cast belongs to (when the caller knows it). The
   * overlay resolves the authored VFX by this id — NOT by the baked clip — so
   * skills that share an animation (e.g. several `sword_attack_a` swings) each
   * play their own VFX. Null = fall back to the clip→skill bridge.
   */
  skillId: null as string | null,
  /**
   * Peak overlay blend 0..1 (default 1 = full takeover). The AI assistant binds a
   * clip with a player-chosen blend amount so the cast can layer over locomotion.
   */
  blend: 1,
  /**
   * Multi-phase cast windup factor (ported from the lab's hover-cast timing). `> 1`
   * stretches the cast clip into a deliberate, slowed spell windup; `1` = a normal
   * instant one-shot. Caster (magic) skills set this so the windup reads as a real
   * channel before settling back to locomotion.
   */
  extend: 1,
  /**
   * Optional follow-up baked clip path (no `.json`) chained after the windup for a
   * cast→strike sequence. Buffered through the director so it fires seamlessly at the
   * windup's blend-out window. Null = just the windup, then settle to locomotion.
   */
  followRel: null as string | null,
  /**
   * Bumps when GameCharacter chains a `followRel` strike after the windup — drives
   * the grimoire prop from channel (`openidle`) into its cast-finish clip.
   */
  followToken: 0,
};

/**
 * Cast a weapon skill's animation. By default the SkillVfxOverlay bridges this to
 * the skill's authored VFX (so normal HUD/hotkey casts light up). Pass
 * `vfx = false` when the caller fires the VFX itself with an exact config (the
 * editor's Test/Fire) to avoid a double burst. Pass `skillId` whenever the caller
 * knows the exact skill so the overlay resolves VFX by identity, not by clip.
 */
// Lazy import avoids circular deps — agent log is optional telemetry.
function logSkillCast(skillId: string | null, rel: string): void {
  void import("./worldAgentLog").then(({ pushAgentLog }) => {
    pushAgentLog("skill", `${skillId ?? "skill"} → ${rel}`);
  });
}

export function requestSkill(
  rel: string,
  vfx = true,
  skillId: string | null = null,
  blend = 1,
  extend = 1,
  followRel: string | null = null,
): void {
  skillCast.rel = rel;
  skillCast.vfx = vfx;
  skillCast.skillId = skillId;
  skillCast.blend = blend;
  skillCast.extend = Math.max(0.1, Math.min(5, extend));
  skillCast.followRel = followRel;
  skillCast.followToken = 0;
  skillCast.token++;
  logSkillCast(skillId, rel);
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

// ── Ladder climb volumes ─────────────────────────────────────────────────────
// Ladder kit pieces register a world-space AABB the player can climb. While the
// player's position is inside any volume, GameCharacter drives a vertical climb
// from the existing forward/back move input (no new keybind — Digit/Numpad 1-9
// stay reserved for emotes). Mirrors the prop registry pattern.
export interface LadderVolume {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

const ladderVolumes = new Set<LadderVolume>();

export function registerLadder(v: LadderVolume): void {
  ladderVolumes.add(v);
}

export function unregisterLadder(v: LadderVolume): void {
  ladderVolumes.delete(v);
}

/** True when (x,y,z) is inside any registered ladder volume. */
export function isInsideLadder(x: number, y: number, z: number): boolean {
  return getLadderVolumeAt(x, y, z) !== null;
}

/** Ladder volume containing (x,y,z), or null. */
export function getLadderVolumeAt(
  x: number,
  y: number,
  z: number,
): LadderVolume | null {
/** Return the ladder volume containing (x,y,z), if any. */
export function findLadderVolume(x: number, y: number, z: number): LadderVolume | null {
  for (const v of ladderVolumes) {
    if (
      x >= v.minX &&
      x <= v.maxX &&
      y >= v.minY &&
      y <= v.maxY &&
      z >= v.minZ &&
      z <= v.maxZ
    ) {
      return v;
    }
  }
  return null;
}

/** Unit XZ direction from player toward the ladder center (face this to climb). */
export function ladderFaceYaw(v: LadderVolume, px: number, pz: number): number {
  const cx = (v.minX + v.maxX) * 0.5;
  const cz = (v.minZ + v.maxZ) * 0.5;
  return Math.atan2(cx - px, cz - pz);
/** True when (x,y,z) is inside any registered ladder volume. */
export function isInsideLadder(x: number, y: number, z: number): boolean {
  return findLadderVolume(x, y, z) !== null;
}

// ── Swim volumes (kit water tiles) ───────────────────────────────────────────
export interface SwimVolume {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

const swimVolumes = new Set<SwimVolume>();

export function registerSwim(v: SwimVolume): void {
  swimVolumes.add(v);
}

export function unregisterSwim(v: SwimVolume): void {
  swimVolumes.delete(v);
}

function pointInSwimVolume(v: SwimVolume, x: number, y: number, z: number): boolean {
  return (
    x >= v.minX &&
    x <= v.maxX &&
    y >= v.minY &&
    y <= v.maxY &&
    z >= v.minZ &&
    z <= v.maxZ
  );
}

/** First swim volume containing the point, if any. */
export function findSwimVolume(
  x: number,
  y: number,
  z: number,
): SwimVolume | null {
  for (const v of swimVolumes) {
    if (pointInSwimVolume(v, x, y, z)) return v;
  }
  return null;
}

/** True when (x,y,z) is inside any registered swim volume. */
export function isInsideSwim(x: number, y: number, z: number): boolean {
  return findSwimVolume(x, y, z) !== null;
}

// ── Water swim volumes (QA pools + kit tiles) ────────────────────────────────
export type WaterVolume = SwimVolume;

const waterVolumes = new Set<WaterVolume>();

export function registerWater(v: WaterVolume): void {
  waterVolumes.add(v);
}

export function unregisterWater(v: WaterVolume): void {
  waterVolumes.delete(v);
}

export function getWaterVolumes(): WaterVolume[] {
  return [...waterVolumes];
}

export function isInWater(x: number, y: number, z: number): boolean {
  for (const v of waterVolumes) {
    if (
      x >= v.minX &&
      x <= v.maxX &&
      y >= v.minY &&
      y <= v.maxY &&
      z >= v.minZ &&
      z <= v.maxZ
    ) {
      return true;
    }
  }
  return false;
}

/** Surface Y of the containing water volume, or null when dry. */
export function waterSurfaceAt(x: number, y: number, z: number): number | null {
  for (const v of waterVolumes) {
    if (
      x >= v.minX &&
      x <= v.maxX &&
      y >= v.minY &&
      y <= v.maxY &&
      z >= v.minZ &&
      z <= v.maxZ
    ) {
      return v.maxY;
    }
  }
  return null;
}

/** Chest-height sample — true inside any swim or water volume. */
export function isPlayerInWater(
  x: number,
  y: number,
  z: number,
  sampleOffsetY = 0.35,
): boolean {
  const sy = y + sampleOffsetY;
  return isInsideSwim(x, sy, z) || isInWater(x, sy, z);
}

/**
 * One-shot weapon-skill VFX cast (the VFX editor's Test/Fire button, or a hotkey
 * cast). The SkillVfxOverlay reads `payload` when `token` changes and plays the
 * authored charge → cast → travel → impact → ground sequence, then applies the
 * AoE knockback to dummy bodies. `id` is a monotonic event id so overlapping
 * casts each get their own self-cleaning particle lifecycle. `origin`/`dir` are
 * captured (cloned) at cast time so later player movement doesn't drag the VFX.
 */
export interface SkillVfxCastPayload {
  id: number;
  config: SkillVfxConfig;
  origin: THREE.Vector3;
  dir: THREE.Vector3;
}

export const skillVfxCast = {
  payload: null as SkillVfxCastPayload | null,
  token: 0,
};

let vfxEventSeq = 0;

export function requestSkillVfx(
  config: SkillVfxConfig,
  origin: THREE.Vector3,
  dir: THREE.Vector3,
): number {
  vfxEventSeq++;
  skillVfxCast.payload = {
    id: vfxEventSeq,
    config,
    origin: origin.clone(),
    dir: dir.clone(),
  };
  skillVfxCast.token++;
  return vfxEventSeq;
}

/** Live ground probe — updated each frame by GameCharacter for slope-aware move + VFX. */
export const groundSurface = {
  normal: new THREE.Vector3(0, 1, 0),
  /** Rise/run along current movement intent (positive = uphill ahead). */
  forwardGradient: 0,
  /** Rise/run across the body’s right axis (positive = right side higher). */
  lateralGradient: 0,
  /** World Y at the foot probe (for VFX ground snap). */
  groundY: 0,
  slopeDeg: 0,
  token: 0,
};

export function setGroundSurface(
  normal: THREE.Vector3,
  forwardGradient: number,
  lateralGradient = 0,
  groundY = 0,
): void {
  groundSurface.normal.copy(normal);
  groundSurface.forwardGradient = forwardGradient;
  groundSurface.lateralGradient = lateralGradient;
  groundSurface.groundY = groundY;
  const ny = Math.max(-1, Math.min(1, normal.y));
  groundSurface.slopeDeg = (Math.acos(ny) * 180) / Math.PI;
  groundSurface.token++;
}

export interface FrostWaveSpawn {
  id: number;
  position: THREE.Vector3;
  color: string;
  crestColor: string;
  radius: number;
  duration: number;
}

export const frostWaveSpawns = {
  list: [] as FrostWaveSpawn[],
  token: 0,
};

let frostWaveSeq = 0;

export function requestFrostWave(
  position: THREE.Vector3,
  opts?: Partial<Pick<FrostWaveSpawn, "color" | "crestColor" | "radius" | "duration">>,
): number {
  frostWaveSeq++;
  frostWaveSpawns.list.push({
    id: frostWaveSeq,
    position: position.clone(),
    color: opts?.color ?? "#5fd6ff",
    crestColor: opts?.crestColor ?? "#c9fbff",
    radius: opts?.radius ?? 6,
    duration: opts?.duration ?? 1.1,
  });
  frostWaveSpawns.token++;
  return frostWaveSeq;
}

export function removeFrostWave(id: number): void {
  frostWaveSpawns.list = frostWaveSpawns.list.filter((f) => f.id !== id);
  frostWaveSpawns.token++;
}

export interface MoonBeamSpawn {
  id: number;
  position: THREE.Vector3;
  color: string;
  coreColor: string;
  radius: number;
  height: number;
  duration: number;
}

export const moonBeamSpawns = {
  list: [] as MoonBeamSpawn[],
  token: 0,
};

let moonBeamSeq = 0;

export function requestMoonBeam(
  position: THREE.Vector3,
  opts?: Partial<Pick<MoonBeamSpawn, "color" | "coreColor" | "radius" | "height" | "duration">>,
): number {
  moonBeamSeq++;
  moonBeamSpawns.list.push({
    id: moonBeamSeq,
    position: position.clone(),
    color: opts?.color ?? "#e8f4ff",
    coreColor: opts?.coreColor ?? "#a8d4ff",
    radius: opts?.radius ?? 0.9,
    height: opts?.height ?? 8,
    duration: opts?.duration ?? 1.4,
  });
  moonBeamSpawns.token++;
  return moonBeamSeq;
}

export function removeMoonBeam(id: number): void {
  moonBeamSpawns.list = moonBeamSpawns.list.filter((m) => m.id !== id);
  moonBeamSpawns.token++;
}

export interface GetsugaSpawn {
  id: number;
  origin: THREE.Vector3;
  target: THREE.Vector3;
  color: string;
  scale: number;
  charge: number;
  travelSpeed: number;
}

export const getsugaSpawns = {
  list: [] as GetsugaSpawn[],
  token: 0,
};

let getsugaSeq = 0;

export function requestGetsuga(
  origin: THREE.Vector3,
  target: THREE.Vector3,
  opts?: Partial<Pick<GetsugaSpawn, "color" | "scale" | "charge" | "travelSpeed">>,
): number {
  getsugaSeq++;
  getsugaSpawns.list.push({
    id: getsugaSeq,
    origin: origin.clone(),
    target: target.clone(),
    color: opts?.color ?? "#ffb14d",
    scale: opts?.scale ?? 1,
    charge: opts?.charge ?? 0.35,
    travelSpeed: opts?.travelSpeed ?? 14,
  });
  getsugaSpawns.token++;
  return getsugaSeq;
}

export function removeGetsuga(id: number): void {
  getsugaSpawns.list = getsugaSpawns.list.filter((g) => g.id !== id);
  getsugaSpawns.token++;
}

export interface FireWispSpawn {
  id: number;
  origin: THREE.Vector3;
  target: THREE.Vector3;
  color: string;
  secondaryColor: string;
}

export const fireWispSpawns = {
  list: [] as FireWispSpawn[],
  token: 0,
};

let fireWispSeq = 0;

export function requestFireWisp(
  origin: THREE.Vector3,
  target: THREE.Vector3,
  opts?: Partial<Pick<FireWispSpawn, "color" | "secondaryColor">>,
): number {
  fireWispSeq++;
  fireWispSpawns.list.push({
    id: fireWispSeq,
    origin: origin.clone(),
    target: target.clone(),
    color: opts?.color ?? "#ff6b35",
    secondaryColor: opts?.secondaryColor ?? "#fff3b0",
  });
  fireWispSpawns.token++;
  return fireWispSeq;
}

export function removeFireWisp(id: number): void {
  fireWispSpawns.list = fireWispSpawns.list.filter((w) => w.id !== id);
  fireWispSpawns.token++;
}

export interface FireDragonSpawn {
  id: number;
  target: THREE.Vector3;
  color: string;
  scale: number;
  meteorSize: number;
}

export const fireDragonSpawns = {
  list: [] as FireDragonSpawn[],
  token: 0,
};

let fireDragonSeq = 0;

export function requestFireDragon(
  target: THREE.Vector3,
  opts?: Partial<Pick<FireDragonSpawn, "color" | "scale" | "meteorSize">>,
): number {
  fireDragonSeq++;
  fireDragonSpawns.list.push({
    id: fireDragonSeq,
    target: target.clone(),
    color: opts?.color ?? "#ff5500",
    scale: opts?.scale ?? 1,
    meteorSize: opts?.meteorSize ?? 0.55,
  });
  fireDragonSpawns.token++;
  return fireDragonSeq;
}

export function removeFireDragon(id: number): void {
  fireDragonSpawns.list = fireDragonSpawns.list.filter((d) => d.id !== id);
  fireDragonSpawns.token++;
}

export interface MeteorBoltSpawn {
  id: number;
  origin: THREE.Vector3;
  target: THREE.Vector3;
  color: string;
  size: number;
}

export const meteorBoltSpawns = {
  list: [] as MeteorBoltSpawn[],
  token: 0,
};

let meteorBoltSeq = 0;

export function requestMeteorBolt(
  spawn: Omit<MeteorBoltSpawn, "id">,
): number {
  meteorBoltSeq++;
  meteorBoltSpawns.list.push({ id: meteorBoltSeq, ...spawn });
  meteorBoltSpawns.token++;
  return meteorBoltSeq;
}

export function removeMeteorBolt(id: number): void {
  meteorBoltSpawns.list = meteorBoltSpawns.list.filter((m) => m.id !== id);
  meteorBoltSpawns.token++;
}

export interface SpellSpriteCast {
  id: number;
  spriteId: string;
  position: THREE.Vector3;
  /** Horizontal travel direction (normalized). */
  dir: THREE.Vector3;
  groundNormal: THREE.Vector3;
}

export const spellSpriteCast = {
  payload: null as SpellSpriteCast | null,
  token: 0,
};

let spellSpriteSeq = 0;

export function requestSpellSprite(
  spriteId: string,
  position: THREE.Vector3,
  dir: THREE.Vector3,
  groundNormal?: THREE.Vector3,
): number {
  spellSpriteSeq++;
  spellSpriteCast.payload = {
    id: spellSpriteSeq,
    spriteId,
    position: position.clone(),
    dir: dir.clone(),
    groundNormal: (groundNormal ?? groundSurface.normal).clone(),
  };
  spellSpriteCast.token++;
  return spellSpriteSeq;
}

/**
 * Registry of stand-in NPC dummy bodies (dynamic Rapier bodies) that the skill
 * AoE knockback acts on. Mirrors the prop registry: each dummy registers on
 * mount, unregisters on unmount, so the overlay can iterate live bodies.
 */
const dummyBodies = new Set<RapierRigidBody>();

export function registerDummy(body: RapierRigidBody): void {
  dummyBodies.add(body);
}

export function unregisterDummy(body: RapierRigidBody): void {
  dummyBodies.delete(body);
}

export function getDummyBodies(): RapierRigidBody[] {
  return [...dummyBodies];
}

/** One-shot "respawn the dummies" request, consumed by the Dummies component. */
export const dummyReset = { token: 0 };

export function requestDummyReset(): void {
  dummyReset.token++;
}

/**
 * In-world animation preview request (the HUD anim-test panel). `token` bumps on
 * every request so GameCharacter can detect a NEW one in its frame loop without
 * React. `rel` is a baked clip path (no `.json`) to play on the live character,
 * or null to return to locomotion. Loop clips hold until the player moves; one-
 * shots return to locomotion when they finish.
 */
export const preview = {
  rel: null as string | null,
  loop: false,
  /** Crossfade-in time (seconds) for the previewed clip. */
  fade: 0.15,
  /** Overlay blend influence (0..1) for the previewed clip. */
  blend: 1,
  token: 0,
};

export function requestPreview(rel: string, loop: boolean, blend = 1): void {
  preview.rel = rel;
  preview.loop = loop;
  preview.blend = blend;
  preview.token++;
}

export function clearPreview(): void {
  preview.rel = null;
  preview.loop = false;
  preview.blend = 1;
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

/**
 * Tome / grimoire prop tint slots (one per authored GLB material). The live
 * grimoire re-tints its baseColor maps from these hex values while a TOME is
 * equipped in the off-hand. `token` bumps on every edit for GrimoireProp.
 */
export const tomeProp = {
  colors: ["#7c3aed", "#6d28d9", "#5b21b6", "#a78bfa", "#8b5cf6", "#4c1d95"] as string[],
  token: 0,
};

export function setTomeProp(patch: Partial<Pick<typeof tomeProp, "colors">>): void {
  if (patch.colors) tomeProp.colors = [...patch.colors];
  tomeProp.token++;
}

/**
 * Parkour training intent. `enabled` toggles wall-run / wall-jump / climb (off by
 * default so it never interferes with normal play). `climb` is held (HUD button /
 * key) to scale a wall the character is facing. GameCharacter reads these each
 * frame and overrides locomotion/gravity while a wall is engaged.
 */
export const parkour = { enabled: true, climb: false };

export function setParkourEnabled(on: boolean): void {
  parkour.enabled = on;
  if (!on) parkour.climb = false;
}

/**
 * Play-mode physics tunables (gravity + agility burst force), editable live from
 * the world editor. Gravity stays "normal" by default; `agilityMult` scales the
 * burst speed of jump / dash / roll / dodge relative to normal run speed (default
 * 1.5× — punchier than a stroll). GameCharacter reads these each frame: it drives
 * the Rapier world gravity and derives jump/dodge velocities, so edits take effect
 * immediately without a remount. Persisted to localStorage so tuning survives a
 * reload. `token` bumps on every change for any React listeners.
 */
export type PhysicsTune = {
  /** Downward gravity magnitude in m/s² (applied as world.gravity.y = -gravity). */
  gravity: number;
  /** Jump/dash/roll/dodge burst = normal run speed × this. */
  agilityMult: number;
};

const PHYSICS_TUNE_KEY = "grudge:world:physicsTune";
const PHYSICS_TUNE_DEFAULTS: PhysicsTune = { gravity: 9.81, agilityMult: 1.5 };

function loadPhysicsTune(): PhysicsTune {
  if (typeof localStorage === "undefined") return { ...PHYSICS_TUNE_DEFAULTS };
  try {
    const raw = localStorage.getItem(PHYSICS_TUNE_KEY);
    if (!raw) return { ...PHYSICS_TUNE_DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<PhysicsTune>;
    const g = typeof parsed.gravity === "number" ? parsed.gravity : PHYSICS_TUNE_DEFAULTS.gravity;
    const a =
      typeof parsed.agilityMult === "number" ? parsed.agilityMult : PHYSICS_TUNE_DEFAULTS.agilityMult;
    return {
      gravity: Math.max(0, Math.min(40, g)),
      agilityMult: Math.max(0.5, Math.min(5, a)),
    };
  } catch {
    return { ...PHYSICS_TUNE_DEFAULTS };
  }
}

export const physicsTune: PhysicsTune & { token: number } = {
  ...loadPhysicsTune(),
  token: 0,
};

export const PHYSICS_TUNE_BOUNDS = {
  gravity: { min: 0, max: 40, step: 0.1 },
  agilityMult: { min: 0.5, max: 5, step: 0.1 },
} as const;

export function setPhysicsTune(patch: Partial<PhysicsTune>): void {
  if (typeof patch.gravity === "number") {
    physicsTune.gravity = Math.max(0, Math.min(40, patch.gravity));
  }
  if (typeof patch.agilityMult === "number") {
    physicsTune.agilityMult = Math.max(0.5, Math.min(5, patch.agilityMult));
  }
  physicsTune.token++;
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(
        PHYSICS_TUNE_KEY,
        JSON.stringify({ gravity: physicsTune.gravity, agilityMult: physicsTune.agilityMult }),
      );
    } catch {
      /* ignore quota / privacy-mode failures */
    }
  }
}

export function resetPhysicsTune(): void {
  setPhysicsTune({ ...PHYSICS_TUNE_DEFAULTS });
}

/**
 * Foot-IK tunables (planting the character's feet on the ground / kit stairs). The
 * IK is purely cosmetic skeleton posing — it runs after the animation mixer and
 * never touches the Rapier capsule or world colliders. Edits apply live (the rig
 * reads this singleton each frame) and persist to localStorage. The numeric defaults
 * + slider bounds live in `footIkMath.ts` (FOOT_IK / FOOT_IK_BOUNDS) so the headless
 * harness can assert the underlying solve without a GPU. `token` bumps for listeners.
 */
const FOOT_IK_KEY = "grudge:world:footIkTune";
const FOOT_IK_DEFAULTS: FootIkTune = {
  enabled: FOOT_IK.enabled,
  maxPelvisDrop: FOOT_IK.maxPelvisDrop,
  maxStep: FOOT_IK.maxStep,
  weightRate: FOOT_IK.weightRate,
};

function clampFootIk(t: FootIkTune): FootIkTune {
  const b = FOOT_IK_BOUNDS;
  return {
    enabled: t.enabled,
    maxPelvisDrop: Math.max(b.maxPelvisDrop.min, Math.min(b.maxPelvisDrop.max, t.maxPelvisDrop)),
    maxStep: Math.max(b.maxStep.min, Math.min(b.maxStep.max, t.maxStep)),
    weightRate: Math.max(b.weightRate.min, Math.min(b.weightRate.max, t.weightRate)),
  };
}

function loadFootIkTune(): FootIkTune {
  if (typeof localStorage === "undefined") return { ...FOOT_IK_DEFAULTS };
  try {
    const raw = localStorage.getItem(FOOT_IK_KEY);
    if (!raw) return { ...FOOT_IK_DEFAULTS };
    const p = JSON.parse(raw) as Partial<FootIkTune>;
    return clampFootIk({
      enabled: typeof p.enabled === "boolean" ? p.enabled : FOOT_IK_DEFAULTS.enabled,
      maxPelvisDrop:
        typeof p.maxPelvisDrop === "number" ? p.maxPelvisDrop : FOOT_IK_DEFAULTS.maxPelvisDrop,
      maxStep: typeof p.maxStep === "number" ? p.maxStep : FOOT_IK_DEFAULTS.maxStep,
      weightRate: typeof p.weightRate === "number" ? p.weightRate : FOOT_IK_DEFAULTS.weightRate,
    });
  } catch {
    return { ...FOOT_IK_DEFAULTS };
  }
}

export const footIkTune: FootIkTune & { token: number } = {
  ...loadFootIkTune(),
  token: 0,
};

export function setFootIkTune(patch: Partial<FootIkTune>): void {
  const next = clampFootIk({
    enabled: typeof patch.enabled === "boolean" ? patch.enabled : footIkTune.enabled,
    maxPelvisDrop:
      typeof patch.maxPelvisDrop === "number" ? patch.maxPelvisDrop : footIkTune.maxPelvisDrop,
    maxStep: typeof patch.maxStep === "number" ? patch.maxStep : footIkTune.maxStep,
    weightRate: typeof patch.weightRate === "number" ? patch.weightRate : footIkTune.weightRate,
  });
  footIkTune.enabled = next.enabled;
  footIkTune.maxPelvisDrop = next.maxPelvisDrop;
  footIkTune.maxStep = next.maxStep;
  footIkTune.weightRate = next.weightRate;
  footIkTune.token++;
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(FOOT_IK_KEY, JSON.stringify(next));
    } catch {
      /* ignore quota / privacy-mode failures */
    }
  }
}

export function resetFootIkTune(): void {
  setFootIkTune({ ...FOOT_IK_DEFAULTS });
}

/**
 * Live character anchor registry — the /world equivalent of the vfx-sandbox
 * `muzzle` singleton. GameCharacter publishes the live hand bones each time a
 * character (re)loads, and writes the weapon-tip world position every frame, so
 * VFX components can attach to / track the REAL skeleton instead of static
 * offsets. `handL`/`handR` are the actual Bip001 bone Object3Ds (HotHands
 * re-parents an aura under them); `tip` is a world-space point (the casting
 * hand) refreshed in the frame loop. `token` bumps on bone (re)bind so React
 * VFX layers can re-render against the new skeleton.
 */
export const charAnchors = {
  handL: null as THREE.Object3D | null,
  handR: null as THREE.Object3D | null,
  /** Spine / torso bone for full-body auras (Fire Aura catalog effect). */
  spine: null as THREE.Object3D | null,
  tip: new THREE.Vector3(0, 1.25, 0),
  tipReady: false,
  token: 0,
};

export function setCharBones(
  handL: THREE.Object3D | null,
  handR: THREE.Object3D | null,
  spine: THREE.Object3D | null = null,
): void {
  charAnchors.handL = handL;
  charAnchors.handR = handR;
  charAnchors.spine = spine;
  charAnchors.token++;
}

export function clearCharBones(): void {
  charAnchors.handL = null;
  charAnchors.handR = null;
  charAnchors.spine = null;
  charAnchors.tipReady = false;
  charAnchors.token++;
}

/** Effect Library — click-to-place pending effect + deploy counter for the HUD. */
export const effectLibrary = {
  pendingEffectId: null as string | null,
  deployedCount: 0,
  token: 0,
};

const effectLibListeners = new Set<() => void>();

function bumpEffectLibrary(): void {
  effectLibrary.token++;
  for (const fn of effectLibListeners) fn();
}

export function subscribeEffectLibrary(cb: () => void): () => void {
  effectLibListeners.add(cb);
  return () => effectLibListeners.delete(cb);
}

export function getEffectLibraryPendingId(): string | null {
  return effectLibrary.pendingEffectId;
}

export function getEffectLibraryDeployedCount(): number {
  return effectLibrary.deployedCount;
}

export function setEffectLibraryPending(effectId: string | null): void {
  effectLibrary.pendingEffectId = effectId;
  bumpEffectLibrary();
}

export function noteEffectLibraryDeploy(): void {
  effectLibrary.deployedCount++;
  effectLibrary.pendingEffectId = null;
  bumpEffectLibrary();
}

export function clearEffectLibraryDeploys(): void {
  effectLibrary.deployedCount = 0;
  effectLibrary.pendingEffectId = null;
  bumpEffectLibrary();
}

/**
 * @deprecated Legacy persistent slot — use `ephemeralAura` (timed start→finish).
 * Kept only so `clearDeployedPersistent` can reset stale client state.
 */
export const fantasyPersistent = {
  effectId: null as string | null,
  token: 0,
};

export function setFantasyPersistent(effectId: string | null): void {
  fantasyPersistent.effectId = effectId;
  fantasyPersistent.token++;
}

/** Timed hand/aura attachment — visible during play, cleared when `until` passes. */
export const ephemeralAura = {
  effectId: null as string | null,
  until: 0,
  token: 0,
};

const EPHEMERAL_AURA_SEC: Record<string, number> = {
  fire_hand: 2.2,
  holy_hands: 2.2,
  arcane_hands: 2.4,
  fire_aura: 3.2,
  arcane_swirl: 3,
  fire_wisps: 2.6,
};

export function requestEphemeralAura(effectId: string, durationSec?: number): void {
  const dur = durationSec ?? EPHEMERAL_AURA_SEC[effectId] ?? 2.5;
  ephemeralAura.effectId = effectId;
  ephemeralAura.until = Date.now() + dur * 1000;
  ephemeralAura.token++;
}

/** Call each frame (WorldVfxLayer) to retire finished auras from the scene. */
export function tickEphemeralAura(): void {
  if (ephemeralAura.effectId && Date.now() >= ephemeralAura.until) {
    ephemeralAura.effectId = null;
    ephemeralAura.until = 0;
    ephemeralAura.token++;
  }
}

export function clearEphemeralAura(): void {
  if (!ephemeralAura.effectId) return;
  ephemeralAura.effectId = null;
  ephemeralAura.until = 0;
  ephemeralAura.token++;
}

/**
 * Ported vfx-sandbox effect triggers. `vfxSlash` is a one-shot weapon-tip blade
 * arc. `token` lets WorldVfxLayer detect changes without React churn.
 */
export const vfxAura = { on: false, token: 0 };

/** @deprecated Use `requestEphemeralAura` — auras are timed, not toggled on. */
export function setVfxAura(on: boolean): void {
  vfxAura.on = on;
  vfxAura.token++;
}

export const vfxSlash = { token: 0, color: "#ffb14d" };

export function requestVfxSlash(color = "#ffb14d"): void {
  vfxSlash.color = color;
  vfxSlash.token++;
}

export interface GroundSlamSpawn {
  id: number;
  position: THREE.Vector3;
  color: string;
  radius: number;
  meteor: boolean;
  debrisCount: number;
}

export const groundSlamSpawns = {
  list: [] as GroundSlamSpawn[],
  token: 0,
};

let groundSlamSeq = 0;

export function requestGroundSlam(
  position: THREE.Vector3,
  opts?: Partial<Pick<GroundSlamSpawn, "color" | "radius" | "meteor" | "debrisCount">>,
): number {
  groundSlamSeq++;
  groundSlamSpawns.list.push({
    id: groundSlamSeq,
    position: position.clone(),
    color: opts?.color ?? "#ff6600",
    radius: opts?.radius ?? 3.2,
    meteor: opts?.meteor ?? false,
    debrisCount: opts?.debrisCount ?? 48,
  });
  groundSlamSpawns.token++;
  return groundSlamSeq;
}

export function removeGroundSlam(id: number): void {
  groundSlamSpawns.list = groundSlamSpawns.list.filter((g) => g.id !== id);
  groundSlamSpawns.token++;
}

/** Reset all transient world input — call on unmount so a remount starts clean. */
export function resetWorldInput(): void {
  clearEffectLibraryDeploys();
  clearEphemeralAura();
  fantasyPersistent.effectId = null;
  fantasyPersistent.token++;
  vfxAura.on = false;
  vfxAura.token++;
  vfxSlash.token++;
  getsugaSpawns.list = [];
  getsugaSpawns.token++;
  frostWaveSpawns.list = [];
  frostWaveSpawns.token++;
  moonBeamSpawns.list = [];
  moonBeamSpawns.token++;
  fireWispSpawns.list = [];
  fireWispSpawns.token++;
  fireDragonSpawns.list = [];
  fireDragonSpawns.token++;
  meteorBoltSpawns.list = [];
  meteorBoltSpawns.token++;
  groundSlamSpawns.list = [];
  groundSlamSpawns.token++;
  spellSpriteCast.payload = null;
  spellSpriteCast.token++;
  setGroundSurface(new THREE.Vector3(0, 1, 0), 0, 0, 0);
  clearCharBones();
  parkour.climb = false;
  setPlayerAvoid(false, 0);
  setCoverActive(false);
  coverState.token++;
  aerialEvadeReq.token++;
  aim.rmb = false;
  aim.focusEnabled = false;
  aim.hitMarker = 0;
  bumpCombatHud();
  setBlockHold(false);
  moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = false;
  moveInput.sprint = false;
  moveInput.crouch = false;
  camHold.left = camHold.right = camHold.up = camHold.down = camHold.zin = camHold.zout = false;
  camState.yaw = 0;
  camState.height = 0;
  camState.dist = 0;
  attack.requested = false;
  heavyAttack.requested = false;
  slide.token++;
  modifier.alt = false;
  softLock.active = false;
  softLock.targetId = null;
  softLock.token++;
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
  skillCast.skillId = null;
  skillCast.extend = 1;
  skillCast.followRel = null;
  skillCast.followToken = 0;
  skillCast.token++;
  playerPos.set(0, 0, 0);
}
