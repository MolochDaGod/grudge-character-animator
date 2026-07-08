// ── Fishing line tension + phase machine ────────────────────────────────────
//
// Best practice: do NOT ragdoll the fish or the angler for line play.
//   • Player  → baked clips via AnimationDirector overlay (cast / idle / reel / catch).
//   • Fish    → small dynamic prop (GLB swim loop + procedural struggle offset).
//   • Line    → spring-damper (or Verlet) between rod-tip bone and mouth attach.
//   • Ragdoll → reserve for player death/knockback (character-viewer ragdoll.ts).
//
// Phases:
//   cast     — fishing_cast one-shot
//   hold     — line in water, waiting (fishing_idle)
//   hooked   — fish on hook, still submerged → tension drives lean + struggle
//   reel     — player holds reel input while hooked
//   captured — fish above water → catch one-shot, dangle from line / hand
//   fail     — line snap / escape

import { bakedPathForKey } from "./animDefaults";

export type FishingPhase =
  | "idle"
  | "cast"
  | "hold"
  | "hooked"
  | "reel"
  | "captured"
  | "fail";

/** Stable baked paths — proxies until dedicated wait/reel/catch clips are baked. */
export const FISH_CLIP = {
  cast: bakedPathForKey("fishing_cast") ?? "uploads_2026_06/survival/fishing cast",
  idle: bakedPathForKey("fishing_idle") ?? "uploads_2026_06/survival/fishing idle",
  wait: bakedPathForKey("fishing_wait") ?? bakedPathForKey("fishing_idle") ?? "uploads_2026_06/survival/fishing idle",
  reel: bakedPathForKey("fishing_reel") ?? bakedPathForKey("fishing_idle") ?? "uploads_2026_06/survival/fishing idle",
  catch: bakedPathForKey("fishing_catch") ?? bakedPathForKey("harvest") ?? "uploads/action/movingHarvesting",
  fail: bakedPathForKey("fishing_fail") ?? bakedPathForKey("hit_knockback") ?? "uploads/action/Aerial_Evade",
} as const;

export interface FishingPhysicsConfig {
  /** Rest line length after cast (world units). */
  restLength: number;
  /** Max stretch before snap (restLength * mult). */
  maxStretchMult: number;
  /** Spring stiffness rod tip → hook. */
  springK: number;
  /** Velocity damping on the hook/fish anchor. */
  damping: number;
  /** Horizontal struggle impulse while hooked in water. */
  struggleAmp: number;
  /** Struggle frequency (rad/s). */
  struggleHz: number;
  /** Reel speed — shortens rest length per second while reeling. */
  reelRate: number;
  /** Water Y — fish below this is "in water" (buoyancy + drag). */
  waterLevel: number;
  /** Drag multiplier when submerged. */
  waterDrag: number;
  /** Buoyancy offset applied to fish Y while submerged. */
  buoyancy: number;
  /** Overlay blend for fishing poses over locomotion. */
  overlayBlend: number;
  /** Torso lean (rad) at full tension. */
  maxLeanRad: number;
}

export const DEFAULT_FISHING_PHYSICS: FishingPhysicsConfig = {
  restLength: 4.5,
  maxStretchMult: 1.55,
  springK: 28,
  damping: 6.5,
  struggleAmp: 1.2,
  struggleHz: 3.2,
  reelRate: 0.85,
  waterLevel: 0,
  waterDrag: 0.82,
  buoyancy: 0.15,
  overlayBlend: 0.62,
  maxLeanRad: 0.22,
};

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface FishingLineState {
  rodTip: Vec3;
  hook: Vec3;
  hookVel: Vec3;
  fishMouth: Vec3;
  /** Current rest length (shortens while reeling). */
  restLength: number;
  /** 0..1 normalized tension for animator + UI. */
  tension: number;
  /** Whether a fish is attached to the hook. */
  hooked: boolean;
  /** Fish world position (prop root). */
  fishPos: Vec3;
  fishVel: Vec3;
  strugglePhase: number;
}

export function createFishingLineState(cfg: FishingPhysicsConfig, rodTip: Vec3): FishingLineState {
  const hook = { ...rodTip };
  hook.y -= cfg.restLength * 0.35;
  return {
    rodTip: { ...rodTip },
    hook,
    hookVel: { x: 0, y: 0, z: 0 },
    fishMouth: { ...hook },
    restLength: cfg.restLength,
    tension: 0,
    hooked: false,
    fishPos: { ...hook },
    fishVel: { x: 0, y: 0, z: 0 },
    strugglePhase: 0,
  };
}

function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
}

function sub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function scale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

function norm(a: Vec3): Vec3 {
  const len = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / len, y: a.y / len, z: a.z / len };
}

/** Classify animator phase from session flags. */
export function classifyFishingPhase(
  active: boolean,
  casting: boolean,
  hooked: boolean,
  reeling: boolean,
  captured: boolean,
  failed: boolean,
): FishingPhase {
  if (!active) return "idle";
  if (failed) return "fail";
  if (captured) return "captured";
  if (casting) return "cast";
  if (hooked && reeling) return "reel";
  if (hooked) return "hooked";
  return "hold";
}

/** Map phase → baked clip path for AnimationDirector / state bridge. */
export function fishClipForPhase(phase: FishingPhase): string {
  switch (phase) {
    case "cast":
      return FISH_CLIP.cast;
    case "hold":
      return FISH_CLIP.wait;
    case "hooked":
    case "reel":
      return FISH_CLIP.reel;
    case "captured":
      return FISH_CLIP.catch;
    case "fail":
      return FISH_CLIP.fail;
    default:
      return FISH_CLIP.idle;
  }
}

export interface FishingAnimHints {
  phase: FishingPhase;
  clipPath: string;
  loop: boolean;
  overlayBlend: number;
  /** Clip timeScale — reel speeds up with tension. */
  timeScale: number;
  /** Pitch lean (rad) applied to torso / camera kick. */
  torsoLean: number;
  /** True when fish is out of water (captured / dangling). */
  outOfWater: boolean;
}

export function fishingAnimHints(
  cfg: FishingPhysicsConfig,
  phase: FishingPhase,
  tension: number,
): FishingAnimHints {
  const t = Math.min(1, Math.max(0, tension));
  const outOfWater = phase === "captured";
  const loop = phase === "hold" || phase === "hooked" || phase === "reel";
  let timeScale = 1;
  if (phase === "reel") timeScale = 1 + t * 0.65;
  if (phase === "hooked") timeScale = 1 + t * 0.25;

  return {
    phase,
    clipPath: fishClipForPhase(phase),
    loop,
    overlayBlend: phase === "idle" ? 0 : cfg.overlayBlend,
    timeScale,
    torsoLean: (phase === "hooked" || phase === "reel") ? cfg.maxLeanRad * t : 0,
    outOfWater,
  };
}

export interface FishingStepInput {
  dt: number;
  rodTip: Vec3;
  reeling: boolean;
  /** Optional external pull on the fish (AI flee). */
  fishPull?: Vec3;
}

export interface FishingStepResult {
  state: FishingLineState;
  tension: number;
  lineSnapped: boolean;
  captured: boolean;
  inWater: boolean;
}

/**
 * Advance hook + fish with spring-damper line physics.
 * Call each frame while phase is hold / hooked / reel.
 */
export function stepFishingLine(
  cfg: FishingPhysicsConfig,
  state: FishingLineState,
  input: FishingStepInput,
): FishingStepResult {
  const next: FishingLineState = {
    ...state,
    rodTip: { ...input.rodTip },
    hook: { ...state.hook },
    hookVel: { ...state.hookVel },
    fishPos: { ...state.fishPos },
    fishVel: { ...state.fishVel },
  };

  if (input.reeling && state.hooked) {
    next.restLength = Math.max(0.8, state.restLength - cfg.reelRate * input.dt);
  }

  const maxLen = next.restLength * cfg.maxStretchMult;

  if (state.hooked) {
    next.strugglePhase = state.strugglePhase + cfg.struggleHz * input.dt;
    const lineDir = norm(sub(next.rodTip, next.fishPos));
    const perpX = { x: -lineDir.z, y: 0, z: lineDir.x };
    const struggle = scale(
      perpX,
      Math.sin(next.strugglePhase) * cfg.struggleAmp * (1 - next.tension * 0.35),
    );

    const inWater = next.fishPos.y < cfg.waterLevel;
    let accel = { x: 0, y: 0, z: 0 };
    if (input.fishPull) accel = add(accel, input.fishPull);
    if (inWater) {
      accel = add(accel, struggle);
      accel.y += cfg.buoyancy;
      next.fishVel = scale(next.fishVel, cfg.waterDrag);
    } else {
      accel.y -= 9.8 * input.dt * 0.35;
    }

    next.fishVel = add(next.fishVel, scale(accel, input.dt));
    next.fishPos = add(next.fishPos, scale(next.fishVel, input.dt));

    // Mouth constrained near hook; hook follows fish with spring to rod.
    next.hook = { ...next.fishPos };
    next.fishMouth = { ...next.fishPos };
  }

  const delta = sub(next.hook, next.rodTip);
  const len = Math.hypot(delta.x, delta.y, delta.z) || 0.001;
  const dir = scale(delta, 1 / len);
  const stretch = Math.max(0, len - next.restLength);
  const springForce = stretch * cfg.springK;
  const damp = scale(next.hookVel, -cfg.damping);
  const accel = add(scale(dir, springForce), damp);
  next.hookVel = add(next.hookVel, scale(accel, input.dt));
  next.hook = add(next.hook, scale(next.hookVel, input.dt));

  if (state.hooked) {
    next.fishPos = { ...next.hook };
    next.fishMouth = { ...next.hook };
  }

  const finalLen = dist(next.rodTip, state.hooked ? next.fishPos : next.hook);
  const tension = Math.min(1, stretch / Math.max(0.001, maxLen - next.restLength));
  next.tension = tension;

  const lineSnapped = tension >= 0.98 && state.hooked;
  const inWater = next.fishPos.y < cfg.waterLevel;
  const captured = state.hooked && !inWater && finalLen < next.restLength * 1.1;

  return { state: next, tension, lineSnapped, captured, inWater };
}

/** Attach a fish at the hook when a bite registers. */
export function hookFish(state: FishingLineState, fishPos: Vec3): FishingLineState {
  return {
    ...state,
    hooked: true,
    fishPos: { ...fishPos },
    fishMouth: { ...fishPos },
    hook: { ...fishPos },
    hookVel: { x: 0, y: 0, z: 0 },
    fishVel: { x: 0, y: 0, z: 0 },
    tension: 0.15,
  };
}

/** Reset line after capture, fail, or cancel. */
export function resetFishingLine(
  cfg: FishingPhysicsConfig,
  rodTip: Vec3,
): FishingLineState {
  return createFishingLineState(cfg, rodTip);
}