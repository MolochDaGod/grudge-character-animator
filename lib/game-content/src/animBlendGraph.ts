// ── Animation blend graph (shared contract) ───────────────────────────────────
//
// Data-only blend system attached to every character: 1D gait + 2D loco
// (speed × direction), crossfade rules, additive layers, upper/lower masks,
// root-motion vs in-place flags, and a state machine with conditions.
// Runtime lives in character-kit BlendLayer; this module is the SSOT for
// weights, fades, and when each studio role is legal.

import {
  STUDIO_ANIM_BANK_BY_ROLE,
  type StudioAnimRole,
  bakedForStudioRole,
} from "./studioAnimBank";

/** Character animation state used by the studio + Spar AI. */
export type AnimGraphState =
  | "idle"
  | "loco"
  | "sprint"
  | "air"
  | "dodge"
  | "attack"
  | "block"
  | "cast"
  | "hit"
  | "down"
  | "dead"
  | "emote";

export type BodyMask = "full" | "upper" | "lower" | "additive";

export interface CrossfadeRule {
  from: AnimGraphState | "*";
  to: AnimGraphState;
  /** Seconds. */
  fade: number;
  /** Optional minimum time in `from` before transition is allowed. */
  minFromTime?: number;
}

export interface BlendSpace1D {
  id: string;
  /** Parameter name (usually "speed"). */
  param: "speed";
  /** Samples along 0..1 mapped to studio roles. */
  samples: { at: number; role: StudioAnimRole }[];
}

export interface BlendSpace2D {
  id: string;
  /** X = direction radians (-π..π, 0 = forward), Y = speed 0..1. */
  samples: {
    dir: number;
    speed: number;
    role: StudioAnimRole;
  }[];
}

export interface AdditiveLayerDef {
  id: string;
  role: StudioAnimRole;
  /** Peak weight 0..1 when fully active. */
  weight: number;
  mask: BodyMask;
  loop: boolean;
}

export interface AnimStateDef {
  id: AnimGraphState;
  /** Primary role played while in this state (loco uses blend spaces). */
  role?: StudioAnimRole;
  loop: boolean;
  mask: BodyMask;
  rootMotion: boolean;
  /** Overlay blend vs locomotion (1 = full replace). */
  overlayBlend: number;
}

export interface AnimGraphConditions {
  moving: boolean;
  sprinting: boolean;
  grounded: boolean;
  blocking: boolean;
  casting: boolean;
  attacking: boolean;
  dodging: boolean;
  hitReact: boolean;
  knockedDown: boolean;
  dead: boolean;
  emoting: boolean;
  /** Horizontal move intent length 0..1. */
  speed: number;
  /** Move facing radians, 0 = forward. */
  direction: number;
}

export interface BlendGraphControls {
  /** Global crossfade override (studio UI). null = use rule table. */
  crossfadeOverride: number | null;
  /** Manual 1D gait preview 0..1 (studio). */
  gaitPreview: number;
  /** Manual 2D direction preview radians. */
  directionPreview: number;
  /** Additive layer weights keyed by AdditiveLayerDef.id. */
  additiveWeights: Record<string, number>;
  /** Upper-body attack-while-moving blend 0..1. */
  upperBodyBlend: number;
  /** Force a state for studio preview (null = evaluate conditions). */
  forceState: AnimGraphState | null;
}

export const DEFAULT_BLEND_CONTROLS: BlendGraphControls = {
  crossfadeOverride: null,
  gaitPreview: 0,
  directionPreview: 0,
  additiveWeights: { breathe: 0.15, flinch: 0, aim: 0 },
  upperBodyBlend: 0.72,
  forceState: null,
};

/** 1D locomotion bands — mirrors AnimationDirector gait centers. */
export const LOCO_BLEND_1D: BlendSpace1D = {
  id: "loco_gait",
  param: "speed",
  samples: [
    { at: 0, role: "idle" },
    { at: 0.34, role: "walk" },
    { at: 0.7, role: "run" },
    { at: 1, role: "sprint" },
  ],
};

/** Coarse 2D space: forward / back / left / right at walk+run. */
export const LOCO_BLEND_2D: BlendSpace2D = {
  id: "loco_dir",
  samples: [
    { dir: 0, speed: 0.34, role: "walk" },
    { dir: 0, speed: 0.7, role: "run" },
    { dir: 0, speed: 1, role: "sprint" },
    { dir: Math.PI, speed: 0.34, role: "walk" },
    { dir: Math.PI, speed: 0.7, role: "run" },
    { dir: -Math.PI / 2, speed: 0.34, role: "strafe_l" },
    { dir: -Math.PI / 2, speed: 0.7, role: "strafe_l" },
    { dir: Math.PI / 2, speed: 0.34, role: "strafe_r" },
    { dir: Math.PI / 2, speed: 0.7, role: "strafe_r" },
  ],
};

export const CROSSFADE_RULES: readonly CrossfadeRule[] = [
  { from: "*", to: "idle", fade: 0.18 },
  { from: "*", to: "loco", fade: 0.14 },
  { from: "*", to: "sprint", fade: 0.12 },
  { from: "idle", to: "loco", fade: 0.16 },
  { from: "loco", to: "sprint", fade: 0.1 },
  { from: "sprint", to: "loco", fade: 0.14 },
  { from: "*", to: "attack", fade: 0.08 },
  { from: "attack", to: "loco", fade: 0.12 },
  { from: "attack", to: "idle", fade: 0.14 },
  { from: "*", to: "block", fade: 0.06 },
  { from: "block", to: "idle", fade: 0.1 },
  { from: "*", to: "dodge", fade: 0.05 },
  { from: "dodge", to: "loco", fade: 0.12 },
  { from: "*", to: "cast", fade: 0.1 },
  { from: "cast", to: "idle", fade: 0.16 },
  { from: "*", to: "hit", fade: 0.04 },
  { from: "hit", to: "idle", fade: 0.14 },
  { from: "*", to: "down", fade: 0.08 },
  { from: "down", to: "idle", fade: 0.2 },
  { from: "*", to: "dead", fade: 0.1 },
  { from: "*", to: "air", fade: 0.08 },
  { from: "air", to: "idle", fade: 0.1 },
  { from: "*", to: "emote", fade: 0.15 },
];

export const ADDITIVE_LAYERS: readonly AdditiveLayerDef[] = [
  { id: "breathe", role: "breathe", weight: 0.15, mask: "additive", loop: true },
  { id: "flinch", role: "hit_flinch", weight: 0.55, mask: "additive", loop: false },
  { id: "aim", role: "block", weight: 0.35, mask: "upper", loop: true },
];

export const ANIM_STATES: Record<AnimGraphState, AnimStateDef> = {
  idle: { id: "idle", role: "idle", loop: true, mask: "full", rootMotion: false, overlayBlend: 0 },
  loco: { id: "loco", loop: true, mask: "full", rootMotion: false, overlayBlend: 0 },
  sprint: { id: "sprint", role: "sprint", loop: true, mask: "full", rootMotion: false, overlayBlend: 0 },
  air: { id: "air", role: "fall", loop: true, mask: "full", rootMotion: true, overlayBlend: 1 },
  dodge: { id: "dodge", role: "dodge_f", loop: false, mask: "full", rootMotion: true, overlayBlend: 1 },
  attack: {
    id: "attack",
    role: "attack_light",
    loop: false,
    mask: "upper",
    rootMotion: false,
    overlayBlend: 0.92,
  },
  block: { id: "block", role: "block", loop: false, mask: "upper", rootMotion: false, overlayBlend: 0.8 },
  cast: { id: "cast", role: "cast", loop: false, mask: "upper", rootMotion: false, overlayBlend: 0.82 },
  hit: { id: "hit", role: "hit_stagger", loop: false, mask: "full", rootMotion: false, overlayBlend: 1 },
  down: { id: "down", role: "knockdown", loop: false, mask: "full", rootMotion: true, overlayBlend: 1 },
  dead: { id: "dead", role: "death", loop: false, mask: "full", rootMotion: true, overlayBlend: 1 },
  emote: { id: "emote", role: "emote_taunt", loop: false, mask: "full", rootMotion: false, overlayBlend: 1 },
};

export function crossfadeFor(
  from: AnimGraphState,
  to: AnimGraphState,
  controls?: Pick<BlendGraphControls, "crossfadeOverride">,
): number {
  if (controls?.crossfadeOverride != null && Number.isFinite(controls.crossfadeOverride)) {
    return Math.max(0, controls.crossfadeOverride);
  }
  const exact = CROSSFADE_RULES.find((r) => r.from === from && r.to === to);
  if (exact) return exact.fade;
  const wild = CROSSFADE_RULES.find((r) => r.from === "*" && r.to === to);
  return wild?.fade ?? 0.12;
}

/** Pick 1D loco role from speed (0..1). */
export function sampleBlend1D(speed: number, space: BlendSpace1D = LOCO_BLEND_1D): StudioAnimRole {
  const s = Math.min(1, Math.max(0, speed));
  const samples = space.samples;
  if (s <= samples[0]!.at) return samples[0]!.role;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i]!;
    const b = samples[i + 1]!;
    if (s >= a.at && s <= b.at) {
      const t = (s - a.at) / Math.max(1e-6, b.at - a.at);
      return t < 0.5 ? a.role : b.role;
    }
  }
  return samples[samples.length - 1]!.role;
}

/** Nearest 2D sample (direction × speed). */
export function sampleBlend2D(
  direction: number,
  speed: number,
  space: BlendSpace2D = LOCO_BLEND_2D,
): StudioAnimRole {
  if (speed < 0.08) return "idle";
  let best = space.samples[0]!;
  let bestDist = Infinity;
  for (const sample of space.samples) {
    let dDir = Math.abs(wrapPi(direction - sample.dir));
    const dSp = Math.abs(speed - sample.speed);
    const dist = dDir * 0.7 + dSp;
    if (dist < bestDist) {
      bestDist = dist;
      best = sample;
    }
  }
  return best.role;
}

function wrapPi(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

/**
 * Evaluate conditions → next graph state. Priority: dead > down > hit > dodge >
 * air > attack > cast > block > emote > sprint > loco > idle.
 */
export function evaluateAnimState(
  c: AnimGraphConditions,
  controls?: Pick<BlendGraphControls, "forceState">,
): AnimGraphState {
  if (controls?.forceState) return controls.forceState;
  if (c.dead) return "dead";
  if (c.knockedDown) return "down";
  if (c.hitReact) return "hit";
  if (c.dodging) return "dodge";
  if (!c.grounded) return "air";
  if (c.attacking) return "attack";
  if (c.casting) return "cast";
  if (c.blocking) return "block";
  if (c.emoting) return "emote";
  if (c.sprinting && c.moving) return "sprint";
  if (c.moving || c.speed > 0.08) return "loco";
  return "idle";
}

/** Resolve which studio role the graph wants for the active state. */
export function roleForState(
  state: AnimGraphState,
  c: AnimGraphConditions,
  controls?: Pick<BlendGraphControls, "gaitPreview" | "directionPreview">,
): StudioAnimRole {
  const def = ANIM_STATES[state];
  if (state === "loco") {
    const speed = controls?.gaitPreview != null && controls.gaitPreview > 0
      ? controls.gaitPreview
      : c.speed;
    const dir = controls?.directionPreview ?? c.direction;
    // Prefer 2D when strafing; else 1D gait.
    if (Math.abs(wrapPi(dir)) > 0.6 && speed > 0.1) {
      return sampleBlend2D(dir, speed);
    }
    return sampleBlend1D(speed);
  }
  if (state === "dodge") {
    const dir = c.direction;
    if (dir > 2.2 || dir < -2.2) return "dodge_b";
    if (dir < -0.6) return "dodge_l";
    if (dir > 0.6) return "dodge_r";
    return "dodge_f";
  }
  if (state === "air") {
    return c.speed < 0.05 && c.grounded === false ? (c.moving ? "jump" : "fall") : "fall";
  }
  return def.role ?? "idle";
}

export function overlayBlendForState(
  state: AnimGraphState,
  controls?: Pick<BlendGraphControls, "upperBodyBlend">,
): number {
  const def = ANIM_STATES[state];
  if (def.mask === "upper" && controls?.upperBodyBlend != null) {
    return Math.min(1, Math.max(0, controls.upperBodyBlend));
  }
  return def.overlayBlend;
}

export function isRootMotionRole(role: StudioAnimRole): boolean {
  return !!STUDIO_ANIM_BANK_BY_ROLE[role]?.rootMotion;
}

export function bakedRolePath(role: StudioAnimRole): string {
  return bakedForStudioRole(role);
}

export const EMPTY_ANIM_CONDITIONS: AnimGraphConditions = {
  moving: false,
  sprinting: false,
  grounded: true,
  blocking: false,
  casting: false,
  attacking: false,
  dodging: false,
  hitReact: false,
  knockedDown: false,
  dead: false,
  emoting: false,
  speed: 0,
  direction: 0,
};
