// ── Universal locomotion contract (ALL characters) ───────────────────────────
//
// Every playable body (Grudge-6 races, Nexus prefabs, NPC archetypes) uses the
// SAME navigation + action/adventure locomotion system. Weapon packs may only
// tint combat idle/walk/run/sprint — they must NOT replace traversal, water,
// climb, jump, dodge, slide, harvest, dash, or aerial evade.
//
// Runtime path:
//   LOCO_BEHAVIOR_GROUPS  → defaultAnimKey → ANIM_BY_KEY.baked / atlas
//   resolveLocoBehavior() → optional animBindings override
//   GameCharacter         → AnimationDirector + Rapier (one controller for all)
//
// New characters = same skeleton (Bip001 rotation-only clips) + this contract.
// Do not add per-race forks for basic navigation or adventure moves.

import { ANIM_BY_KEY } from "./animations";
import {
  CHARGE_SKILL_STARTER,
  CHARGE_SKILL_STRIKE,
  PASSIVE_DODGE_CLIP,
  ROLL_BAKED_DEFAULTS,
  TRAVERSAL_DEFAULTS,
  WALL_RUN_BAKED,
  type LocoBand,
} from "./animDefaults";
import {
  ALL_LOCO_BEHAVIOR_IDS,
  defaultBakedForBehavior,
  type LocoBehaviorId,
} from "./locoBehaviors";
import { TRAVERSAL_PRELOAD_PATHS, atlasBakedForKey } from "./locomotionAtlas";

/** Contract domains every character must support. */
export type UniversalLocoDomain =
  | "ground"
  | "jump"
  | "land"
  | "climb"
  | "wall"
  | "water"
  | "dodge"
  | "slide"
  | "crawl"
  | "harvest"
  | "dash"
  | "motion";

/**
 * Shared ground navigation bands (weapon-agnostic fallback).
 * Weapon loco profiles may overlay idle/walk/run/sprint for combat stance, but
 * when a pack has no entry these paths apply — same for every race.
 */
export const UNIVERSAL_GROUND_LOCO: Record<LocoBand, string> = {
  idle: ANIM_BY_KEY.idle?.baked ?? "locomotion/idle",
  walk: ANIM_BY_KEY.walk?.baked ?? "locomotion/walking",
  run: ANIM_BY_KEY.run?.baked ?? "mixamo/locomotion/running",
  sprint: ANIM_BY_KEY.sprint?.baked ?? "mixamo/locomotion/running",
};

/**
 * Adventure / traversal defaults shared by ALL characters (not weapon-tinted).
 * Keys are gameplay moments; values are baked paths under `/anims/baked`.
 */
export const UNIVERSAL_ADVENTURE_LOCO = {
  // Jump / air
  jump_start: defaultBakedForBehavior("jump_start") ?? "locomotion/jump",
  jump_air: defaultBakedForBehavior("jump_air") ?? "locomotion/falling_idle",
  double_jump: defaultBakedForBehavior("double_jump") ?? "locomotion/front flip",
  fall: defaultBakedForBehavior("fall") ?? "locomotion/falling_idle",
  // Land
  land_normal: defaultBakedForBehavior("land_normal") ?? "uploads/locomotion/stop_walking",
  land_hard: defaultBakedForBehavior("land_hard") ?? "locomotion/jump",
  land_hurt: defaultBakedForBehavior("land_hurt") ?? "uploads/locomotion/Jumping_Down_1",
  land_roll: defaultBakedForBehavior("land_roll") ?? ROLL_BAKED_DEFAULTS.f,
  // Climb / ledge
  climb: defaultBakedForBehavior("climb") ?? TRAVERSAL_DEFAULTS.ladder,
  climb_short_ledge: defaultBakedForBehavior("climb_short_ledge") ?? "uploads_2026_06/traversal/sprint to wall climb",
  climb_ladder: defaultBakedForBehavior("climb_ladder") ?? TRAVERSAL_DEFAULTS.ladder,
  mantle: defaultBakedForBehavior("mantle") ?? TRAVERSAL_DEFAULTS.mantle,
  // Wall
  wall_run: defaultBakedForBehavior("wall_run") ?? WALL_RUN_BAKED,
  wall_jump: defaultBakedForBehavior("wall_jump") ?? TRAVERSAL_DEFAULTS.wall_jump,
  wall_hang: defaultBakedForBehavior("wall_hang") ?? TRAVERSAL_DEFAULTS.wall_hang,
  // Water (basic locomotion — all characters)
  swim: defaultBakedForBehavior("swim") ?? "locomotion/swim",
  swim_fast: defaultBakedForBehavior("swim") ?? "locomotion/swim_fast",
  tread_water: defaultBakedForBehavior("tread_water") ?? "locomotion/tread_water",
  dive_in: defaultBakedForBehavior("dive_in") ?? "locomotion/dive_in",
  fall_in: defaultBakedForBehavior("fall_in") ?? "locomotion/fall_in",
  run_to_fall: defaultBakedForBehavior("run_to_fall") ?? "locomotion/run_to_fall",
  run_to_dive_in: defaultBakedForBehavior("run_to_dive_in") ?? "locomotion/run_to_dive_in",
  swim_to_edge: defaultBakedForBehavior("swim_to_edge") ?? "locomotion/swim_to_edge",
  // Dodge / roll / air evade
  dodge_fwd: ROLL_BAKED_DEFAULTS.f,
  dodge_back: ROLL_BAKED_DEFAULTS.b,
  dodge_l: ROLL_BAKED_DEFAULTS.l,
  dodge_r: ROLL_BAKED_DEFAULTS.r,
  aerial_evade: defaultBakedForBehavior("aerial_evade") ?? "locomotion/aerial_evade",
  passive_dodge: PASSIVE_DODGE_CLIP,
  // Slide / crawl
  slide: defaultBakedForBehavior("slide") ?? TRAVERSAL_DEFAULTS.slide,
  crawl: defaultBakedForBehavior("crawl") ?? TRAVERSAL_DEFAULTS.crawl,
  // Cover / sneak / crouch (Left Ctrl near walls)
  stand_to_cover: defaultBakedForBehavior("stand_to_cover") ?? "locomotion/stand_to_cover",
  cover_to_stand: defaultBakedForBehavior("cover_to_stand") ?? "locomotion/cover_to_stand",
  crouch_idle: defaultBakedForBehavior("crouch_idle") ?? "locomotion/crouch_idle",
  sneak_l: defaultBakedForBehavior("sneak_l") ?? "locomotion/sneak_l",
  sneak_r: defaultBakedForBehavior("sneak_r") ?? "locomotion/sneak_r",
  cover_sneak_l: defaultBakedForBehavior("cover_sneak_l") ?? "locomotion/cover_sneak_l",
  cover_sneak_r: defaultBakedForBehavior("cover_sneak_r") ?? "locomotion/cover_sneak_r",
  // Harvest / interact
  harvest: defaultBakedForBehavior("harvest") ?? atlasBakedForKey("harvest") ?? "uploads/action/movingHarvesting",
  bandage: defaultBakedForBehavior("bandage") ?? atlasBakedForKey("apply_bandage") ?? "uploads/action/crafting",
  // Dash / charge motion
  charge_start: defaultBakedForBehavior("charge_start") ?? CHARGE_SKILL_STARTER,
  charge_dash: defaultBakedForBehavior("charge_dash") ?? CHARGE_SKILL_STRIKE,
} as const;

export type UniversalAdventureKey = keyof typeof UNIVERSAL_ADVENTURE_LOCO;

/**
 * Every LocoBehaviorId is required for every character. Used by validators and
 * the /world LocoBindings panel.
 */
export const UNIVERSAL_LOCO_BEHAVIOR_IDS: readonly LocoBehaviorId[] = ALL_LOCO_BEHAVIOR_IDS;

/**
 * Warm-cache list for /world character mount — traversal + adventure + dodges.
 * Weapon-specific ground gait is loaded separately from the equip profile.
 */
/** Explicit water set every character preloads (basic locomotion). */
export const UNIVERSAL_WATER_LOCO_PATHS: string[] = [
  UNIVERSAL_ADVENTURE_LOCO.swim,
  UNIVERSAL_ADVENTURE_LOCO.swim_fast,
  UNIVERSAL_ADVENTURE_LOCO.tread_water,
  UNIVERSAL_ADVENTURE_LOCO.dive_in,
  UNIVERSAL_ADVENTURE_LOCO.fall_in,
  UNIVERSAL_ADVENTURE_LOCO.run_to_fall,
  UNIVERSAL_ADVENTURE_LOCO.run_to_dive_in,
  UNIVERSAL_ADVENTURE_LOCO.swim_to_edge,
];

/** Cover / sneak / crouch clips every character preloads. */
export const UNIVERSAL_COVER_LOCO_PATHS: string[] = [
  UNIVERSAL_ADVENTURE_LOCO.stand_to_cover,
  UNIVERSAL_ADVENTURE_LOCO.cover_to_stand,
  UNIVERSAL_ADVENTURE_LOCO.crouch_idle,
  UNIVERSAL_ADVENTURE_LOCO.sneak_l,
  UNIVERSAL_ADVENTURE_LOCO.sneak_r,
  UNIVERSAL_ADVENTURE_LOCO.cover_sneak_l,
  UNIVERSAL_ADVENTURE_LOCO.cover_sneak_r,
];

export const UNIVERSAL_LOCO_PRELOAD_PATHS: string[] = [
  ...new Set(
    [
      ...TRAVERSAL_PRELOAD_PATHS,
      ...Object.values(UNIVERSAL_GROUND_LOCO),
      ...Object.values(UNIVERSAL_ADVENTURE_LOCO),
      ...UNIVERSAL_WATER_LOCO_PATHS,
      ...UNIVERSAL_COVER_LOCO_PATHS,
      UNIVERSAL_ADVENTURE_LOCO.dodge_fwd,
      UNIVERSAL_ADVENTURE_LOCO.dodge_back,
      UNIVERSAL_ADVENTURE_LOCO.dodge_l,
      UNIVERSAL_ADVENTURE_LOCO.dodge_r,
      UNIVERSAL_ADVENTURE_LOCO.aerial_evade,
      UNIVERSAL_ADVENTURE_LOCO.slide,
      UNIVERSAL_ADVENTURE_LOCO.crawl,
      UNIVERSAL_ADVENTURE_LOCO.harvest,
      UNIVERSAL_ADVENTURE_LOCO.bandage,
      UNIVERSAL_ADVENTURE_LOCO.charge_start,
      UNIVERSAL_ADVENTURE_LOCO.charge_dash,
      UNIVERSAL_ADVENTURE_LOCO.double_jump,
      UNIVERSAL_ADVENTURE_LOCO.jump_start,
      UNIVERSAL_ADVENTURE_LOCO.jump_air,
      UNIVERSAL_ADVENTURE_LOCO.mantle,
      UNIVERSAL_ADVENTURE_LOCO.wall_jump,
      UNIVERSAL_ADVENTURE_LOCO.wall_run,
    ].filter((p): p is string => typeof p === "string" && p.length > 0),
  ),
];

/**
 * Resolve a universal adventure clip — behavior override first, then contract default.
 * GameCharacter and NPC controllers should call this (or resolveLocoBehavior) so
 * every body shares the same adventure moves.
 */
export function universalAdventureBaked(
  key: UniversalAdventureKey,
  behaviorOverride?: string | null,
): string {
  if (behaviorOverride) return behaviorOverride;
  return UNIVERSAL_ADVENTURE_LOCO[key];
}

/**
 * Coverage report: which behavior slots lack a baked path.
 * Empty array = full universal coverage (required for shipping a new character).
 */
export function universalLocoMissingBaked(): LocoBehaviorId[] {
  return UNIVERSAL_LOCO_BEHAVIOR_IDS.filter((id) => !defaultBakedForBehavior(id));
}

/** True when every universal behavior slot resolves a baked clip. */
export function isUniversalLocoComplete(): boolean {
  return universalLocoMissingBaked().length === 0;
}

/**
 * Design rule for contributors: adventure/navigation clips are NOT per-weapon.
 * Only these bands may vary by equip / anim pack:
 */
export const WEAPON_TINTABLE_LOCO_BANDS: readonly LocoBand[] = [
  "idle",
  "walk",
  "run",
  "sprint",
];
