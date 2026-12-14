// ── Studio Spar AI profiles ───────────────────────────────────────────────────
//
// Selectable opponent brains for Character Studio Spar mode. Every profile can
// fight ANY character in ANY era — they only emit intents that the shared
// blend/state graph understands (no per-era AI forks).
//
// Implementation: utility AI (score actions each tick) with light behavior-tree
// sequencing for combos. Pure data + functions; runtime drives BlendLayer.

import type { AiDifficulty } from "./entitySpec";
import type { AnimGraphConditions, AnimGraphState } from "./animBlendGraph";
import { SPAR_COMBO_ROLES, type StudioAnimRole } from "./studioAnimBank";

export type SparAiProfileId =
  | "passive_dummy"
  | "sparring"
  | "aggressive_rush"
  | "zoner_caster"
  | "defensive_counter"
  | "boss";

export interface SparAiProfile {
  id: SparAiProfileId;
  label: string;
  description: string;
  /** Maps onto EntitySpec.ai.behavior vocabulary where possible. */
  behaviorHint: "passive" | "defensive" | "aggressive" | "support" | "patrol";
  defaultDifficulty: AiDifficulty;
  /** Preferred spacing in meters (studio approx). */
  idealRange: number;
  /** Reaction delay scale (1 = medium). */
  reactionScale: number;
  /** Chance 0..1 to block when threatened. */
  blockChance: number;
  /** Chance 0..1 to dodge instead of block. */
  dodgeChance: number;
  /** Weight bias toward cast/ki vs melee. */
  castBias: number;
  /** Aggression 0..1 (seek / pressure). */
  aggression: number;
  /** Combo length preference. */
  comboDepth: number;
}

export const SPAR_AI_PROFILES: readonly SparAiProfile[] = [
  {
    id: "passive_dummy",
    label: "Passive Dummy",
    description: "Stands still. Takes hits. Optional flinch only.",
    behaviorHint: "passive",
    defaultDifficulty: "easy",
    idealRange: 2.2,
    reactionScale: 2,
    blockChance: 0,
    dodgeChance: 0,
    castBias: 0,
    aggression: 0,
    comboDepth: 0,
  },
  {
    id: "sparring",
    label: "Sparring Partner",
    description: "Balanced spacing, light strings, occasional blocks.",
    behaviorHint: "defensive",
    defaultDifficulty: "medium",
    idealRange: 2.4,
    reactionScale: 1,
    blockChance: 0.35,
    dodgeChance: 0.2,
    castBias: 0.15,
    aggression: 0.45,
    comboDepth: 2,
  },
  {
    id: "aggressive_rush",
    label: "Aggressive Rushdown",
    description: "Closes gap fast, pressure light→heavy strings.",
    behaviorHint: "aggressive",
    defaultDifficulty: "hard",
    idealRange: 1.6,
    reactionScale: 0.7,
    blockChance: 0.15,
    dodgeChance: 0.25,
    castBias: 0.05,
    aggression: 0.9,
    comboDepth: 3,
  },
  {
    id: "zoner_caster",
    label: "Zoner / Caster",
    description: "Keeps distance, charges ki, casts, kites.",
    behaviorHint: "support",
    defaultDifficulty: "hard",
    idealRange: 4.5,
    reactionScale: 0.85,
    blockChance: 0.2,
    dodgeChance: 0.35,
    castBias: 0.85,
    aggression: 0.35,
    comboDepth: 1,
  },
  {
    id: "defensive_counter",
    label: "Defensive Counter",
    description: "Blocks and dodges, punishes with short counters.",
    behaviorHint: "defensive",
    defaultDifficulty: "hard",
    idealRange: 2.8,
    reactionScale: 0.6,
    blockChance: 0.55,
    dodgeChance: 0.4,
    castBias: 0.1,
    aggression: 0.3,
    comboDepth: 2,
  },
  {
    id: "boss",
    label: "Boss",
    description: "High aggression, long combos, mixes cast and melee.",
    behaviorHint: "aggressive",
    defaultDifficulty: "elite",
    idealRange: 2.0,
    reactionScale: 0.5,
    blockChance: 0.4,
    dodgeChance: 0.35,
    castBias: 0.4,
    aggression: 0.95,
    comboDepth: 4,
  },
] as const;

export const SPAR_AI_BY_ID: Record<SparAiProfileId, SparAiProfile> = Object.fromEntries(
  SPAR_AI_PROFILES.map((p) => [p.id, p]),
) as Record<SparAiProfileId, SparAiProfile>;

export type SparActionId =
  | "wait"
  | "approach"
  | "retreat"
  | "strafe"
  | "attack_light"
  | "attack_heavy"
  | "block"
  | "dodge"
  | "cast"
  | "ki_charge"
  | "emote";

export interface SparIntent {
  action: SparActionId;
  role: StudioAnimRole;
  /** Desired graph state hint. */
  state: AnimGraphState;
  /** Move speed 0..1. */
  speed: number;
  /** Move direction radians (0 forward). */
  direction: number;
  /** Overlay blend for upper-body actions. */
  blend: number;
  /** Seconds until next decision (reaction gate). */
  holdSec: number;
}

export interface SparWorldSnapshot {
  /** Distance to player / spar partner. */
  distance: number;
  /** Angle to player (opponent-local). */
  angleToPlayer: number;
  /** Player is attacking / casting. */
  playerThreatening: boolean;
  /** Opponent HP fraction 0..1 (studio simulated). */
  hp: number;
  /** Time since last decision. */
  sinceDecision: number;
  /** Difficulty scaling applied on top of profile. */
  difficulty: AiDifficulty;
}

const DIFFICULTY_SCALE: Record<AiDifficulty, { react: number; block: number; dodge: number; aggro: number }> = {
  easy: { react: 1.6, block: 0.7, dodge: 0.6, aggro: 0.7 },
  medium: { react: 1, block: 1, dodge: 1, aggro: 1 },
  hard: { react: 0.75, block: 1.15, dodge: 1.15, aggro: 1.15 },
  elite: { react: 0.5, block: 1.35, dodge: 1.35, aggro: 1.3 },
};

function rng(seed: number): number {
  // Simple deterministic-ish hash → 0..1 for tests; runtime may pass Math.random via seed.
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

interface ScoredAction {
  action: SparActionId;
  score: number;
}

/**
 * Utility AI: score candidate actions from profile + world, pick best, emit intent.
 */
export function tickSparAi(
  profile: SparAiProfile,
  world: SparWorldSnapshot,
  clockSec: number,
): SparIntent {
  const d = DIFFICULTY_SCALE[world.difficulty];
  const reaction = profile.reactionScale * d.react;
  if (world.sinceDecision < 0.12 * reaction && profile.id !== "passive_dummy") {
    return holdIntent(profile, world);
  }

  const candidates: ScoredAction[] = [
    { action: "wait", score: 0.15 },
    { action: "approach", score: 0 },
    { action: "retreat", score: 0 },
    { action: "strafe", score: 0.1 },
    { action: "attack_light", score: 0 },
    { action: "attack_heavy", score: 0 },
    { action: "block", score: 0 },
    { action: "dodge", score: 0 },
    { action: "cast", score: 0 },
    { action: "ki_charge", score: 0 },
    { action: "emote", score: profile.id === "passive_dummy" ? 0.05 : 0.02 },
  ];

  const rangeErr = world.distance - profile.idealRange;
  const aggro = profile.aggression * d.aggro;

  for (const c of candidates) {
    switch (c.action) {
      case "approach":
        c.score = rangeErr > 0.35 ? aggro * (0.4 + Math.min(1.5, rangeErr / 3)) : 0.05;
        break;
      case "retreat":
        c.score = rangeErr < -0.5 ? (1 - aggro) * 0.7 + profile.castBias * 0.4 : 0.05;
        if (world.playerThreatening) c.score += profile.dodgeChance * 0.3;
        break;
      case "strafe":
        c.score = 0.2 + profile.dodgeChance * 0.25;
        if (Math.abs(rangeErr) < 0.8) c.score += 0.25;
        break;
      case "attack_light":
        c.score =
          world.distance < profile.idealRange + 1.2
            ? aggro * 0.85 * (1 - profile.castBias * 0.5)
            : 0.05;
        break;
      case "attack_heavy":
        c.score =
          world.distance < profile.idealRange + 0.8
            ? aggro * 0.55 * (profile.comboDepth / 4)
            : 0.02;
        break;
      case "block":
        c.score = world.playerThreatening
          ? profile.blockChance * d.block * 1.4
          : profile.blockChance * 0.1;
        break;
      case "dodge":
        c.score = world.playerThreatening
          ? profile.dodgeChance * d.dodge * 1.5
          : profile.dodgeChance * 0.15;
        break;
      case "cast":
        c.score =
          world.distance > profile.idealRange - 0.5
            ? profile.castBias * aggro * 1.1
            : profile.castBias * 0.2;
        break;
      case "ki_charge":
        c.score = profile.castBias * 0.45 * (world.hp > 0.35 ? 1 : 0.3);
        break;
      case "wait":
        c.score = profile.id === "passive_dummy" ? 2 : 0.12 * (1 - aggro);
        break;
      default:
        break;
    }
  }

  // Soft random tie-break.
  const seed = clockSec * 10 + world.distance * 3 + profile.id.length;
  for (const c of candidates) c.score += rng(seed + c.action.length) * 0.08;

  candidates.sort((a, b) => b.score - a.score);
  const pick = candidates[0]?.action ?? "wait";
  return intentFromAction(pick, profile, world, reaction);
}

function holdIntent(profile: SparAiProfile, world: SparWorldSnapshot): SparIntent {
  return {
    action: "wait",
    role: "idle",
    state: "idle",
    speed: 0,
    direction: 0,
    blend: 0,
    holdSec: 0.05 * profile.reactionScale,
  };
}

function intentFromAction(
  action: SparActionId,
  profile: SparAiProfile,
  world: SparWorldSnapshot,
  reaction: number,
): SparIntent {
  const toward = world.angleToPlayer;
  const away = wrapPi(world.angleToPlayer + Math.PI);
  const hold = 0.28 * reaction;

  switch (action) {
    case "approach":
      return {
        action,
        role: world.distance > 3.5 ? "run" : "walk",
        state: world.distance > 3.5 ? "sprint" : "loco",
        speed: world.distance > 3.5 ? 0.85 : 0.45,
        direction: toward,
        blend: 0,
        holdSec: hold,
      };
    case "retreat":
      return {
        action,
        role: "walk",
        state: "loco",
        speed: 0.4,
        direction: away,
        blend: 0,
        holdSec: hold,
      };
    case "strafe":
      return {
        action,
        role: rng(world.distance + 1) > 0.5 ? "strafe_l" : "strafe_r",
        state: "loco",
        speed: 0.4,
        direction: rng(world.distance + 2) > 0.5 ? -Math.PI / 2 : Math.PI / 2,
        blend: 0,
        holdSec: hold * 1.2,
      };
    case "attack_light":
      return {
        action,
        role: SPAR_COMBO_ROLES[0]!,
        state: "attack",
        speed: profile.aggression > 0.7 ? 0.25 : 0,
        direction: toward,
        blend: 0.9,
        holdSec: hold * 1.1,
      };
    case "attack_heavy":
      return {
        action,
        role: "attack_heavy",
        state: "attack",
        speed: 0,
        direction: toward,
        blend: 1,
        holdSec: hold * 1.4,
      };
    case "block":
      return {
        action,
        role: "block",
        state: "block",
        speed: 0,
        direction: toward,
        blend: 0.8,
        holdSec: hold * 0.9,
      };
    case "dodge":
      return {
        action,
        role: "dodge_b",
        state: "dodge",
        speed: 0.6,
        direction: away,
        blend: 1,
        holdSec: hold * 0.8,
      };
    case "cast":
      return {
        action,
        role: "cast",
        state: "cast",
        speed: 0,
        direction: toward,
        blend: 0.85,
        holdSec: hold * 1.3,
      };
    case "ki_charge":
      return {
        action,
        role: "ki_charge",
        state: "cast",
        speed: 0,
        direction: toward,
        blend: 0.7,
        holdSec: hold * 1.6,
      };
    case "emote":
      return {
        action,
        role: "emote_taunt",
        state: "emote",
        speed: 0,
        direction: toward,
        blend: 1,
        holdSec: hold * 2,
      };
    case "wait":
    default:
      return {
        action: "wait",
        role: "idle",
        state: "idle",
        speed: 0,
        direction: 0,
        blend: 0,
        holdSec: hold,
      };
  }
}

function wrapPi(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

/** Map a Spar intent into AnimGraphConditions for the blend evaluator. */
export function conditionsFromSparIntent(
  intent: SparIntent,
  grounded = true,
): AnimGraphConditions {
  return {
    moving: intent.speed > 0.08 && (intent.state === "loco" || intent.state === "sprint"),
    sprinting: intent.state === "sprint" || intent.speed > 0.8,
    grounded,
    blocking: intent.state === "block",
    casting: intent.state === "cast",
    attacking: intent.state === "attack",
    dodging: intent.state === "dodge",
    hitReact: intent.state === "hit",
    knockedDown: intent.state === "down",
    dead: intent.state === "dead",
    emoting: intent.state === "emote",
    speed: intent.speed,
    direction: intent.direction,
  };
}

export function listSparProfiles(): SparAiProfile[] {
  return [...SPAR_AI_PROFILES];
}
