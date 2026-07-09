// ── Universal animation defaults ──────────────────────────────────────────────
//
// Single source of truth for locomotion, weapon skills, traversal, harvest, and
// swim defaults. Consumed by /world (Bip001 races + Nexus + NPC archetypes),
// the AI assistant, anim-test bindings, and character-viewer gear presets.
//
// Keys reference ANIM_LIBRARY stable ids; baked paths resolve through ANIM_BY_KEY.
//
// CONTRACT: see universalLoco.ts — every character shares the same adventure /
// navigation locomotion (climb, swim, jump, dodge, slide, harvest, dash, …).
// Only idle/walk/run/sprint may be weapon-tinted; never fork traversal per race.

import { ANIM_BY_KEY, type AnimCategory } from "./animations";
import {
  placementBlendFor,
  placementCastExtendFor,
  placementFollowAnimKeyFor,
} from "./weaponSkillPlacements";

/** Loadout / stance families (matches character-kit AnimPack). */
export type AnimPackId = "magic" | "sword_shield" | "longbow" | "rifle" | "pistol" | "unarmed";

export type LocoBand = "idle" | "walk" | "run" | "sprint";

export type GameplayMode =
  | "combat"
  | "harvest"
  | "swim"
  | "climb"
  | "traversal"
  | "social";

export type TraversalKind =
  | "ladder"
  | "mantle"
  | "wall_jump"
  | "wall_hang"
  | "crawl"
  | "slide";

/** Baked clip path (no `.json`) per locomotion band. */
export type LocoBakedSet = Record<LocoBand, string>;

function bakedOr(key: string, fallback: string): string {
  return ANIM_BY_KEY[key]?.baked ?? fallback;
}

/** Per-pack locomotion defaults — all paths under `/anims/baked/`. */
export const LOCO_BAKED_BY_PACK: Record<AnimPackId, LocoBakedSet> = {
  unarmed: {
    // Match ANIM_PACK_CLIPS.unarmed.idle — not the generic locomotion/idle key.
    idle: "unarmed/fight_idle",
    walk: bakedOr("walk", "locomotion/walking"),
    run: bakedOr("run", "locomotion/running"),
    sprint: bakedOr("sprint", "uploads_2026_06/locomotion/running"),
  },
  sword_shield: {
    idle: bakedOr("idle_shield", "sword_shield/sword and shield idle"),
    walk: bakedOr("walk", "locomotion/walking"),
    run: bakedOr("run", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
    run: bakedOr("run", "locomotion/running"),
    sprint: bakedOr("sprint", "uploads_2026_06/locomotion/running"),
  },
  magic: {
    // Staff-in-hand ~1.87s standing-idle (not the ~2.6s unarmed action idle).
    idle: bakedOr("magic_idle", "magic/standing-idle"),
    // Staff / mage walk — magic_walk_fwd whenever staff (or magic pack) is equipped.
    walk: bakedOr("magic_walk_fwd", "magic/standing-walk-forward"),
    run: bakedOr("magic_run", "magic/standing-run-forward"),
    sprint: bakedOr("magic_run", "magic/standing-sprint-forward"),
  },
  longbow: {
    idle: bakedOr("bow_idle", "longbow/aim-idle"),
    walk: bakedOr("bow_walk_fwd", "longbow/walk-forward"),
    run: bakedOr("bow_run", "longbow/run-forward"),
    sprint: bakedOr("bow_run", "longbow/run-forward"),
  },
  rifle: {
    idle: bakedOr("rifle_idle_loco", "rifle/rifle-aiming-idle"),
    walk: bakedOr("rifle_walk_fwd", "rifle/walking"),
    run: bakedOr("rifle_run_fwd", "rifle/rifle-run"),
    sprint: bakedOr("rifle_run_fwd", "rifle/rifle-run"),
  },
  pistol: {
    idle: bakedOr("rifle_idle_loco", "locomotion/idle"),
    walk: bakedOr("rifle_walk_fwd", "locomotion/walking"),
    run: bakedOr("rifle_run_fwd", "mixamo/locomotion/running"),
    sprint: bakedOr("sprint", "mixamo/locomotion/running"),
    idle: bakedOr("rifle_idle_loco", "rifle/idle"),
    walk: bakedOr("rifle_walk_fwd", "rifle/walk forward"),
    run: bakedOr("rifle_run_fwd", "rifle/run forward"),
    sprint: bakedOr("rifle_run_fwd", "rifle/run forward"),
  },
  pistol: {
    idle: bakedOr("pistol_idle_loco", "pistol/pistol idle"),
    walk: bakedOr("pistol_walk", "pistol/pistol walk"),
    run: bakedOr("pistol_run", "pistol/pistol run"),
    sprint: bakedOr("pistol_run", "pistol/pistol run"),
  },
};

/** Overlay blend when a skill plays (1 = full body; lower = legs keep locomotion). */
export const SKILL_BLEND_BY_ID: Record<string, number> = {
  // Sword / shield — block and bash keep some leg motion
  "sword.slash": 0.92,
  "sword.dash": 0.88,
  "sword.finisher": 1,
  // Shield smash (torch_run) — full-body bash, high MM / dash impact.
  "shield.bash": 1,
  "shield.smash": 1,
  "shield.dash": 0.95,
  "torch_run": 1,
  // Heavy melee
  "axe.chop": 0.95,
  "axe.rend": 1,
  "hammer.smash": 1,
  "hammer.quake": 1,
  "mace.bash": 0.9,
  "spear.thrust": 0.88,
  "spear.sweep": 1,
  // Casters — quickcast bolt snaps over loco; nova still channels
  "staff.bolt": 0.82,
  "staff.nova": 0.7,
  "staff.lance": 0.85,
  // Ranged
  "bow.shot": 0.65,
  "bow.volley": 0.8,
  "dagger.stab": 0.9,
  "dagger.backstab": 1,
  // Harvest / fishing
  "pick.mine": 1,
  "fish.cast": 0.85,
  "fish.idle": 0.5,
  "fish.reel": 0.72,
  "fish.catch": 0.9,
  "magic_cast_2h": 0.55,
  "unarmed_punch": 0.92,
  "unarmed_hook": 0.9,
  "crawl": 0.7,
};

/** Default overlay blend by animation category when skill id is unknown. */
export const SKILL_BLEND_BY_CATEGORY: Partial<Record<AnimCategory, number>> = {
  combat: 0.92,
  combat_sword: 0.92,
  combat_shield: 0.8,
  combat_unarmed: 0.95,
  combat_throw: 0.85,
  survival: 1,
  traversal: 0.9,
  swimming: 0.6,
  locomotion: 0.5,
};

/** Cast windup multiplier for magic skills (clip timeScale = 1/extend). */
export const CASTER_CAST_EXTEND = 1.8;

/**
 * Quickcast attack scale for mage primary bolts / light attacks.
 * `timeScale = 1 / QUICKCAST_EXTEND` when used as skill extend; light attack uses
 * {@link QUICKCAST_ATTACK_TIME_SCALE} directly.
 */
export const QUICKCAST_EXTEND = 0.55;
/** LMB / combo `magic_cast` playback rate (~1.2s clip → ~0.7s snap). */
export const QUICKCAST_ATTACK_TIME_SCALE = 1 / QUICKCAST_EXTEND;

/**
 * Body played during the cast timer / windup (slowed by `extend`).
 * Race GLB `plant_seed` kneel/work hands — shared cast channel for all casters.
 * Not used for quickcast primary attacks (bolts / missiles) — those play strike only.
 */
export const CAST_TIMER_ANIM_KEY = "plant_seed";
export const CAST_TIMER_CLIP = bakedOr("plant_seed", "locomotion/plant_seed");

/**
 * Skills that channel plant_seed during the cast timer (then strike / follow loop).
 * Primary mage attack (`staff.bolt`) is quickcast — not listed here.
 */
export const CASTER_SKILL_IDS = new Set([
  "staff.nova",
  "unarmed.channel",
]);

/**
 * Primary mage attacks — instant `magic_cast` (no plant_seed cast timer).
 * Hotbar bolts, LMB staff attack, and legacy `staff.bolt`.
 */
export const QUICKCAST_SKILL_IDS = new Set([
  "staff.bolt",
  "staff_fire_bolt",
  "staff_frost_bolt",
  "wand_missile",
  "tome_bolt",
  "tome_smite",
]);

/** staff_fire_bolt, staff.bolt, wand_missile, … */
const QUICKCAST_SKILL_RE =
  /(?:^|[._])(?:fire_)?bolt$|(?:^|[._])frost_bolt$|(?:^|[._])missile$|_fire_bolt|_frost_bolt|_missile/i;

export function isQuickcastSkill(skillId: string | null | undefined): boolean {
  if (!skillId) return false;
  if (QUICKCAST_SKILL_IDS.has(skillId)) return true;
  return QUICKCAST_SKILL_RE.test(skillId);
}

/** STAFF / WAND / TOME — light attack uses quickcast magic_cast. */
export function isMageApiWeapon(apiWeaponId: string | null | undefined): boolean {
  if (!apiWeaponId) return false;
  const id = apiWeaponId.toUpperCase();
  return id === "STAFF" || id === "WAND" || id === "TOME";
}

/** Optional follow-up baked path (no `.json`) after a cast windup. */
export const CAST_FOLLOW_BY_SKILL: Record<string, string> = {};

/**
 * Multi-phase cast timing for requestSkill.
 * - quickcast → strike only, sped-up (no plant_seed)
 * - extend > 1 → windup = plant_seed (slowed), follow = skill strike (or CAST_FOLLOW)
 * - extend 1 + follow only → keep existing follow-only behavior
 */
export function castPhasesForSkill(
  skillId: string,
  skillStrikeBaked: string,
): { extend: number; windup: string; follow?: string } | null {
  if (isQuickcastSkill(skillId)) {
    // Play magic_cast (or skill strike) at quickcast rate — no cast-timer windup.
    return { extend: QUICKCAST_EXTEND, windup: skillStrikeBaked };
  }
  const extend = skillCastExtendFor(skillId);
  const followOverride = CAST_FOLLOW_BY_SKILL[skillId];
  if (extend > 1) {
    return {
      extend,
      windup: CAST_TIMER_CLIP,
      follow: followOverride ?? skillStrikeBaked,
    };
  }
  if (followOverride) {
    return { extend: 1, windup: skillStrikeBaked, follow: followOverride };
  }
  return null;
}

/**
 * Charge / dash skills: crouch windup (`sprint_start`) then the dash swing clip.
 * GameCharacter also extends the right-hand weapon and fires arrival AoE.
 */
export const CHARGE_SKILL_STARTER = bakedOr(
  "sprint_start",
  "uploads_2026_06/locomotion/crouched to sprinting",
);
export const CHARGE_SKILL_STRIKE = bakedOr(
  "sword_dash_attack",
  "sword/great sword slide attack",
);

/**
 * Shield smash (torch_run body) — forward bash with dash + high MM knockback.
 * Distinct from sword_dash_attack (blade extend); this drives shield charge force.
 */
export const SHIELD_SMASH_CLIP = bakedOr("torch_run", "locomotion/torch_run");
export const SHIELD_SMASH_DURATION_S = 0.67;
/** High motion magnitude: dash speed mult of run speed. */
export const SHIELD_SMASH_DASH_MULT = 3.4;
export const SHIELD_SMASH_DASH_S = 0.55;
/** High MM knockback scalars for arrival AoE. */
export const SHIELD_SMASH_KNOCK = 14;
export const SHIELD_SMASH_RADIUS = 4.2;

/** True when a skill is the torch_run shield smash / shield bash. */
export function isShieldSmashSkill(
  skillId: string | null | undefined,
  animKey?: string | null,
  bakedRel?: string | null,
): boolean {
  const key = (animKey ?? "").toLowerCase();
  const id = (skillId ?? "").toLowerCase();
  const rel = (bakedRel ?? "").toLowerCase();
  if (
    key === "torch_run" ||
    key === "shield_bash" ||
    key === "shield_smash" ||
    key === "shield.bash" ||
    key === "shield.smash"
  )
    return true;
  if (rel.includes("torch_run") || rel.includes("torch run")) return true;
  return (
    id === "shield.bash" ||
    id === "shield.smash" ||
    id.includes("shield_bash") ||
    id.includes("shield_smash") ||
    (id.includes("shield") && (id.includes("bash") || id.includes("smash") || id.includes("charge")))
  );
}

/** True when a skill id / anim key is a charge-dash strike. */
export function isChargeDashSkill(skillId: string | null | undefined, animKey?: string | null): boolean {
  if (isShieldSmashSkill(skillId, animKey)) return true;
  const key = (animKey ?? "").toLowerCase();
  if (key === "sword_dash_attack" || key === "shield_dash" || key === "torch_run") return true;
  const id = (skillId ?? "").toLowerCase();
  // Only ids that already bind to the dash-strike clip in the weapon matrix.
  return (
    id.includes("dash") ||
    id.includes("charge") ||
    id.includes("lunge") ||
    id.includes("executioner") ||
    id.includes("ground_slam") ||
    id.includes("ground_pound") ||
    id.includes("skull_split") ||
    id.includes("fearful_swipe") ||
    id.includes("chain_slash") ||
    id.includes("spear_sweep") ||
    id.includes("shield.bash") ||
    id.includes("shield_bash")
  );
}

/** Traversal one-shots / loops keyed by gameplay moment. */
export const TRAVERSAL_DEFAULTS: Record<TraversalKind, string> = {
  ladder: atlasBakedForKey("climb_ladder") ?? TRAVERSAL_ATLAS.ladder,
  // Top of climb + water exit share climbup_1m.
  mantle: atlasBakedForKey("climbup_1m") ?? TRAVERSAL_ATLAS.mantle,
  wall_jump: atlasBakedForKey("wall_jump_start") ?? TRAVERSAL_ATLAS.wall_jump,
  wall_hang: atlasBakedForKey("wall_hang_idle") ?? TRAVERSAL_ATLAS.wall_hang,
  crawl: atlasBakedForKey("crawl") ?? TRAVERSAL_ATLAS.crawl,
  // Complete slide clip — held at ~1s pose for the physics window (not a short loop).
  slide: atlasBakedForKey("slide_start") ?? TRAVERSAL_ATLAS.slide,
  ladder: bakedOr("climb_ladder", "uploads/locomotion/Climbing_Ladder"),
  mantle: bakedOr("climb_to_top", "uploads/locomotion/Climbing_To_Top"),
  wall_jump: bakedOr("wall_jump_start", "uploads/locomotion/Jump_From_Wall"),
  wall_hang: bakedOr("wall_hang_idle", "unarmed/fight_idle"),
  crawl: bakedOr("crawl", "uploads/locomotion/Crawling"),
  slide: bakedOr("slide_loop", "uploads/locomotion/trip_Running_Slide"),
};

/** Optional wall-run loop. */
export const WALL_RUN_BAKED = bakedOr("wall_run", "uploads_2026_06/traversal/wall run");

/** Swim locomotion bands (catalog keys — bake assets land here). */
/**
 * Water locomotion bands (basic set for ALL characters).
 * Idle = tread; walk/run = swim; sprint = swim_fast.
 */
export const SWIM_LOCO_KEYS: LocoBakedSet = {
  idle: "tread_water",
  walk: "swim",
  run: "swim",
  sprint: "swim_fast",
};

/** Baked paths for the water set (race-shared Bip001). */
export const WATER_LOCO_BAKED = {
  swim: bakedOr("swim", "locomotion/swim"),
  swim_fast: bakedOr("swim_fast", "locomotion/swim_fast"),
  tread_water: bakedOr("tread_water", "locomotion/tread_water"),
  dive_in: bakedOr("dive_in", "locomotion/dive_in"),
  fall_in: bakedOr("fall_in", "locomotion/fall_in"),
  run_to_fall: bakedOr("run_to_fall", "locomotion/run_to_fall"),
  run_to_dive_in: bakedOr("run_to_dive_in", "locomotion/run_to_dive_in"),
  swim_to_edge: bakedOr("swim_to_edge", "locomotion/swim_to_edge"),
} as const;

/** Cover / sneak / crouch (Left Ctrl near walls — all characters). */
export const COVER_LOCO_BAKED = {
  stand_to_cover: bakedOr("stand_to_cover", "locomotion/stand_to_cover"),
  cover_to_stand: bakedOr("cover_to_stand", "locomotion/cover_to_stand"),
  crouch_idle: bakedOr("crouch_idle", "locomotion/crouch_idle"),
  sneak_l: bakedOr("sneak_l", "locomotion/sneak_l"),
  sneak_r: bakedOr("sneak_r", "locomotion/sneak_r"),
  cover_sneak_l: bakedOr("cover_sneak_l", "locomotion/cover_sneak_l"),
  cover_sneak_r: bakedOr("cover_sneak_r", "locomotion/cover_sneak_r"),
} as const;

/** Max distance to a wall/fence face to enter cover (m). */
export const COVER_WALL_DIST = 1.15;
/** Horizontal probe length when scanning for cover (m). */
export const COVER_PROBE_LEN = 1.55;

/** Harvest / gather tool → stable anim key. */
export const HARVEST_TOOL_ANIM_KEY: Record<string, string> = {
  "tool.pickaxe": "mine",
  "tool.axe": "chop_tree",
  "tool.hoe": "harvest",
  "tool.watering_can": "watering",
  "tool.fishingrod": "fishing_cast",
  "tool.bandage": "apply_bandage",
  pick: "mine",
  fishing: "fishing_cast",
  bandage: "apply_bandage",
  reload: "reload_gun",
};

/**
 * Shared kneel/work clip (`plant_seed` on race GLBs) used for:
 * - apply bandage
 * - reload gun
 */
export const WORK_HANDS_CLIP_KEY = "plant_seed";
export const APPLY_BANDAGE_KEY = "apply_bandage";
export const RELOAD_GUN_KEY = "reload_gun";

/**
 * Directional dodges for ALL characters (locomotion set).
 * Double-tap W/A/S/D (or arrows) / KeyC with move dir.
 * Durations: fwd/l/r = 1.0s, back = 1.6s.
 * Passive combat-miss proc stays on `dodge` (~2.2s) — not button-bound.
 */
export const ROLL_BAKED_DEFAULTS = {
  f: bakedOr("dodge_fwd", "locomotion/dodge_fwd"),
  b: bakedOr("dodge_back", "locomotion/dodge_back"),
  l: bakedOr("dodge_l", "locomotion/dodge_l"),
  r: bakedOr("dodge_r", "locomotion/dodge_r"),
  f: bakedOr("dodge", "locomotion/dodging"),
  b: bakedOr("dodge", "locomotion/dodging"),
  l: bakedOr("dodge", "locomotion/dodging"),
  r: bakedOr("dodge", "locomotion/dodging"),
} as const;

/** Clip durations (s) — physics burst + one-shot play window. */
export const DODGE_CLIP_DURATION: Record<"f" | "b" | "l" | "r", number> = {
  f: 1.0,
  b: 1.6,
  l: 1.0,
  r: 1.0,
};

/** Same directional set for every armor weight (universal locomotion dodges). */
export const ROLL_BAKED_HEAVY = ROLL_BAKED_DEFAULTS;

/** Armor weight → which roll set the active dodge button uses. */
export type ArmorRollWeight = "light" | "medium" | "heavy";

export function rollBakedForArmor(
  _weight: ArmorRollWeight = "light",
): typeof ROLL_BAKED_DEFAULTS {
  return ROLL_BAKED_DEFAULTS;
}

/** Passive dodge proc clip (combat miss / evasion success). Not button-bound. */
export const PASSIVE_DODGE_CLIP = bakedOr("dodge", "locomotion/dodging");

/** Quick roll catalog key (GLB `slide_exit`) — light armor rolling dodge. */
export const QUICK_ROLL_KEY = "quick_roll";

/**
 * Finisher / jump / air attack — race GLB `attack` (~2.33s).
 * Used as: combo finisher, stunned-enemy hit, jump attack, and in-air attack
 * (blends with other aerial attacks via overlay fade).
 */
export const FINISHER_KEY = "finisher";
export const FINISHER_DURATION_S = 2.33;
export const AIR_ATTACK_KEY = "air_attack";
export const JUMP_ATTACK_KEY = "jump_attack";
/** Optional long lead-in still available for blend layering. */
export const RUN_JUMP_ATTACK_KEY = "run_jump_attack";
/** @deprecated Prefer full finisher clip; tail kept for run_jump_attack blend. */
export const JUMP_ATTACK_TAIL_S = 1.5;

export function finisherBaked(): string {
  return (
    ANIM_BY_KEY[FINISHER_KEY]?.baked ??
    ANIM_BY_KEY.attack_finisher?.baked ??
    ANIM_BY_KEY.jump_attack?.baked ??
    "combat/finisher"
  );
}

/**
 * Air dodge (`aerial_evade`, Key G).
 * Runtime plays only the last TAIL_S of the full clip.
 * Avoid timeline inside the played tail:
 *   [0, EDGE)           — transition into avoid (not invulnerable yet)
 *   [EDGE, EDGE+INVULN) — full avoid: attacks/projectiles pass through (1.5s)
 *   [EDGE+INVULN, EDGE+INVULN+EDGE) — transition back to normal
 */
export const AERIAL_EVADE_KEY = "aerial_evade";
export const AERIAL_EVADE_TAIL_S = 1.8;
export const AERIAL_EVADE_INVULN_S = 1.5;
export const AERIAL_EVADE_EDGE_S = 0.1;

/** True when evade-elapsed time is inside the full invulnerability window. */
export function aerialEvadeIsInvulnerable(elapsedInTail: number): boolean {
  const t = elapsedInTail;
  const start = AERIAL_EVADE_EDGE_S;
  const end = AERIAL_EVADE_EDGE_S + AERIAL_EVADE_INVULN_S;
  return t >= start && t < end;
}

/**
 * Avoid blend 0..1 for VFX / collider fade:
 * ramps 0→1 over EDGE at the front, holds 1 during invuln, ramps 1→0 over EDGE at end.
 */
export function aerialEvadeAvoidBlend(elapsedInTail: number): number {
  const edge = AERIAL_EVADE_EDGE_S;
  const inv = AERIAL_EVADE_INVULN_S;
  if (elapsedInTail < 0) return 0;
  if (elapsedInTail < edge) return elapsedInTail / edge;
  if (elapsedInTail < edge + inv) return 1;
  if (elapsedInTail < edge + inv + edge) {
    return 1 - (elapsedInTail - edge - inv) / edge;
  }
  return 0;
}

/**
 * Fall landing bands (by peak downward speed while airborne, m/s).
 * - soft: hop / short drop → land_normal
 * - hard: medium fall (little→high, NO damage) → wall_jump_land
 * - hurt: fall-damage threshold → land_hurt
 */
export const LAND_SOFT_MAX_SPEED = 4.5;
export const LAND_HARD_MAX_SPEED = 11; // above this = hurt/damage land
export const LAND_HARD_CLIP_KEY = "wall_jump_land";

export type LandKind = "soft" | "hard" | "hurt" | "none";

/** Pick land anim band from peak fall speed (positive = downward magnitude). */
export function landKindFromFallSpeed(peakDownSpeed: number): LandKind {
  if (peakDownSpeed < 2.2) return "none"; // tiny step-off / stairs — no land one-shot
  if (peakDownSpeed < LAND_SOFT_MAX_SPEED) return "soft";
  if (peakDownSpeed < LAND_HARD_MAX_SPEED) return "hard";
  return "hurt";
}

export function asAnimPackId(value: string): AnimPackId {
  return value in LOCO_BAKED_BY_PACK ? (value as AnimPackId) : "unarmed";
}

/** Resolve a locomotion band's baked path for a loadout pack. */
export function locoBakedForPack(pack: AnimPackId, band: LocoBand): string {
  return LOCO_BAKED_BY_PACK[pack][band];
}

/** Full locomotion set for a pack (for AnimationDirector bootstrap). */
export function locoBakedSetForPack(pack: AnimPackId): LocoBakedSet {
  return { ...LOCO_BAKED_BY_PACK[pack] };
}

/** Resolve skill overlay blend: placement → per-skill override → anim key → category → 1. */
export function skillBlendFor(skillId: string, animKey?: string): number {
  const fromPlacement = placementBlendFor(skillId, animKey);
  if (fromPlacement !== undefined) return fromPlacement;
  if (skillId in SKILL_BLEND_BY_ID) return SKILL_BLEND_BY_ID[skillId]!;
  if (animKey && animKey in SKILL_BLEND_BY_ID) return SKILL_BLEND_BY_ID[animKey]!;
  const cat = animKey ? ANIM_BY_KEY[animKey]?.category : undefined;
  if (cat && cat in SKILL_BLEND_BY_CATEGORY) {
    return SKILL_BLEND_BY_CATEGORY[cat as AnimCategory]!;
  }
  return 1;
}

/** Channel / wind-up skills from the 16×6 API matrix (staff, wand, tome, mace). */
const API_CASTER_SKILL_RE =
  /^(staff|wand|tome|mace)_(wave|shield|storm|burst|symbiote|shackle|sanctify|wrath|meteor|inferno|hymn|sigil|apocalypse|chain|pulse)/;
  /^(staff|wand|tome|mace)_(bolt|wave|shield|storm|burst|channel|sanctify|wrath|meteor|inferno|hymn|sigil|apocalypse|missile|chain|pulse)/;

/** Whether a skill should use slowed cast windup (plant_seed). Quickcast bolts = sped-up strike. */
export function skillCastExtendFor(skillId: string): number {
  if (isQuickcastSkill(skillId)) return QUICKCAST_EXTEND;
  const fromPlacement = placementCastExtendFor(skillId);
  if (fromPlacement !== undefined) return fromPlacement;
  if (CASTER_SKILL_IDS.has(skillId)) return CASTER_CAST_EXTEND;
  if (API_CASTER_SKILL_RE.test(skillId)) return CASTER_CAST_EXTEND;
  if (/channel|burst|nova|meteor|inferno|wrath|sanctify/i.test(skillId)) {
    return CASTER_CAST_EXTEND;
  }
  return 1;
}

/** Resolve stable key → baked path (undefined if catalog placeholder). */
export function bakedPathForKey(key: string): string | undefined {
  return ANIM_BY_KEY[key]?.baked;
}

/** NPC / player archetype shares the same defaults — keyed by anim pack. */
export function defaultsForArchetype(pack: AnimPackId): {
  loco: LocoBakedSet;
  roll: typeof ROLL_BAKED_DEFAULTS;
} {
  return {
    loco: locoBakedSetForPack(pack),
    roll: ROLL_BAKED_DEFAULTS,
  };
}