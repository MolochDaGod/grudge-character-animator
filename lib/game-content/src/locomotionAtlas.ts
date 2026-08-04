// ── Locomotion atlas (CDN-verified SSOT) ───────────────────────────────────────
//
// Single source for traversal / swim / climb baked paths and synthetic root-motion
// hints. Baked Bip001 clips are rotation-only (no hip position tracks), so Y/XZ
// travel during mantles, swim-to-shore, and attack lunges is driven by the runtime
// rootMotionDriver using the `rootMotion` fields below.

import type { LocoBehaviorId } from "./locoBehaviors";

/**
 * Locomotion band type lives HERE (not animDefaults) to avoid a circular import:
 *   animDefaults → locomotionAtlas → animDefaults
 * which left `atlasBakedForKey` undefined at module init (Character Studio crash).
 */
export type LocoBand = "idle" | "walk" | "run" | "sprint";

/** Which axes the gameplay moment should nudge the capsule (synthetic root motion). */
export type RootDisplacement = "rotation" | "xz" | "y" | "xyz";

export interface RootMotionHint {
  /** Peak upward velocity (m/s) during the overlay window. */
  yPeak?: number;
  /** Horizontal lunge speed (m/s) along body/camera forward. */
  xzSpeed?: number;
  /** Seconds the synthetic burst is active. */
  duration?: number;
}

export interface LocoAtlasEntry {
  /** Baked path under `/anims/baked` (no `.json`). */
  baked: string;
  displacement: RootDisplacement;
  rootMotion?: RootMotionHint;
  loop?: boolean;
  label?: string;
}

/** Stable anim keys → best verified CDN clip + displacement metadata. */
export const LOCO_ATLAS_BY_KEY: Record<string, LocoAtlasEntry> = {
  // ── Water locomotion (basic set — ALL characters) ───────────────────────────
  // Race GLB `swim` is real water motion (ground crawl is the separate `crawl` key).
  swim: {
    baked: "locomotion/swim",
    displacement: "xz",
    loop: true,
    label: "Swim",
  },
  swim_fast: {
    baked: "locomotion/swim_fast",
    displacement: "xz",
    loop: true,
    label: "Swim fast",
  },
  tread_water: {
    baked: "locomotion/tread_water",
    displacement: "y",
    loop: true,
    label: "Tread water",
  },
  swim_to_edge: {
    baked: "locomotion/swim_to_edge",
    displacement: "y",
    rootMotion: { yPeak: 2.4, xzSpeed: 1.1, duration: 1.1 },
    label: "Swim to edge / exit water",
  },
  dive_in: {
    baked: "locomotion/dive_in",
    displacement: "xyz",
    rootMotion: { yPeak: -1.2, xzSpeed: 2.8, duration: 0.55 },
    label: "Dive into water",
  },
  fall_in: {
    baked: "locomotion/fall_in",
    displacement: "y",
    rootMotion: { yPeak: -3.5, duration: 0.5 },
    label: "Fall into water",
  },
  run_to_fall: {
    baked: "locomotion/run_to_fall",
    displacement: "xyz",
    rootMotion: { yPeak: -2.0, xzSpeed: 2.5, duration: 0.55 },
    label: "Run to fall (into water)",
  },
  run_to_dive_in: {
    baked: "locomotion/run_to_dive_in",
    displacement: "xyz",
    rootMotion: { yPeak: 0.8, xzSpeed: 3.2, duration: 0.6 },
    label: "Run to dive in",
  },
  // Ground crawl (NOT water).
  crawl: {
    baked: "locomotion/crawl",
    displacement: "xz",
    loop: true,
    label: "Crawl",
  },
  // ── Cover / sneak / crouch (Left Ctrl near walls — all characters) ──────────
  stand_to_cover: {
    baked: "locomotion/stand_to_cover",
    displacement: "xz",
    rootMotion: { xzSpeed: 1.2, duration: 0.55 },
    label: "Enter cover",
  },
  cover_to_stand: {
    baked: "locomotion/cover_to_stand",
    displacement: "xz",
    rootMotion: { xzSpeed: 1.0, duration: 0.5 },
    label: "Exit cover",
  },
  crouch_idle: {
    baked: "locomotion/crouch_idle",
    displacement: "rotation",
    loop: true,
    label: "Cover / crouch idle",
  },
  sneak_l: {
    baked: "locomotion/sneak_l",
    displacement: "xz",
    loop: true,
    label: "Sneak left",
  },
  sneak_r: {
    baked: "locomotion/sneak_r",
    displacement: "xz",
    loop: true,
    label: "Sneak right",
  },
  cover_sneak_l: {
    baked: "locomotion/cover_sneak_l",
    displacement: "xz",
    loop: true,
    label: "Cover peek left",
  },
  cover_sneak_r: {
    baked: "locomotion/cover_sneak_r",
    displacement: "xz",
    loop: true,
    label: "Cover peek right",
  },

  // ── Climb / mantle / ladder ─────────────────────────────────────────────────
  climb_short_ledge: {
    // Alias of wall_climb — quick vault onto anything ≤2m with edge + hand latch.
    baked: "uploads_2026_06/traversal/sprint to wall climb",
    displacement: "xyz",
    rootMotion: { yPeak: 1.6, xzSpeed: 1.8, duration: 1.15 },
    label: "Short ledge vault (≤2m)",
  },
  wall_climb: {
    baked: "uploads_2026_06/traversal/sprint to wall climb",
    displacement: "xyz",
    rootMotion: { yPeak: 1.6, xzSpeed: 1.8, duration: 1.15 },
    label: "Wall climb short vault (≤2m, hands on lip)",
  },
  wall_climb_loop: {
    baked: "uploads/locomotion/treeclimbing",
    displacement: "y",
    loop: true,
    label: "Wall climb loop (tall)",
  },
  // Intro 180° only for wrong-facing mount (we snap face instead). Loop last 0.5s.
  climb_ladder: {
    baked: "uploads/locomotion/Climbing_Ladder",
    displacement: "y",
    loop: true,
    label: "Ladder climb (tail loop)",
  },
  // Top of climb + water exit — race GLB name climbup_1m.
  climb_to_top: {
    baked: "locomotion/climbing_to_top",
    displacement: "y",
    rootMotion: { yPeak: 2.8, xzSpeed: 1.6, duration: 1.15 },
    label: "Mantle / top-out",
  },
  climbup_1m: {
    baked: "locomotion/climbing_to_top",
    displacement: "y",
    rootMotion: { yPeak: 2.6, xzSpeed: 1.4, duration: 1.15 },
    label: "Climb top-out / water exit",
  },

  // ── Wall parkour ────────────────────────────────────────────────────────────
  wall_run: {
    baked: "uploads_2026_06/traversal/wall run",
    displacement: "xz",
    loop: true,
    label: "Wall run",
  },
  venom_wallrun: {
    baked: "uploads/locomotion/Wall_Run_3",
    displacement: "xz",
    loop: true,
    label: "Wall run alt",
  },
  // Kick off climb — Left Alt while climbing (wall_jump_start clip).
  wall_jump_start: {
    baked: "uploads/locomotion/Jump_From_Wall",
    displacement: "xyz",
    rootMotion: { yPeak: 4.5, xzSpeed: 3.5, duration: 0.45 },
    label: "Wall jump off climb",
  },
  // Combat spear grab-throw (not parkour latch). Parkour latch uses wall_hang.
  wall_grab: {
    baked: "uploads/locomotion/Jump_From_Wall",
    displacement: "xz",
    label: "Spear grab throw",
  },
  // Hard land / medium fall (no damage) — firm absorb, not hurt.
  wall_jump_land: {
    baked: "locomotion/jump",
    displacement: "y",
    label: "Hard land (no damage)",
  },
  land_hard: {
    baked: "locomotion/jump",
    displacement: "y",
    label: "Hard land (no damage)",
  },
  land_normal: {
    baked: "uploads/locomotion/stop_walking",
    displacement: "rotation",
    label: "Soft land",
  },
  land_hurt: {
    baked: "uploads/locomotion/Jumping_Down_1",
    displacement: "y",
    label: "Land hurt (damage)",
  },
  wall_hang_idle: {
    baked: "uploads/locomotion/Free_Hang_Hop_Left",
    displacement: "y",
    loop: true,
    label: "Wall hang",
  },
  venom_wall_hang: {
    baked: "uploads/locomotion/Free_Hang_Hop_Left",
    displacement: "y",
    loop: true,
    label: "Wall hang alt",
  },
  venom_low_crawl: {
    baked: "uploads/locomotion/Crawling",
    displacement: "xz",
    loop: true,
    label: "Low crawl",
  },
  // Complete slide (~1.53s). Runtime freezes pose at t=1.0s; physics owns travel.
  slide_start: {
    baked: "uploads/locomotion/trip_Running_Slide",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.0, duration: 0.85 },
    loop: false,
    label: "Slide (complete)",
  },
  slide_loop: {
    baked: "uploads/locomotion/trip_Running_Slide",
    displacement: "xz",
    loop: false,
    label: "Slide (held at 1s)",
  },
  // Quick roll (light armor rolling dodge) — was mislabeled as slide exit.
  slide_exit: {
    baked: "uploads/locomotion/Getting_Up",
    displacement: "xz",
    rootMotion: { xzSpeed: 4.0, duration: 0.42 },
    label: "Quick roll",
  },
  quick_roll: {
    baked: "uploads/locomotion/Getting_Up",
    displacement: "xz",
    rootMotion: { xzSpeed: 4.0, duration: 0.42 },
    label: "Quick roll (light armor)",
  },

  // ── Jump / double-jump (universal) ──────────────────────────────────────────
  jump_start: {
    baked: "uploads/locomotion/jump_forward",
    displacement: "y",
    rootMotion: { yPeak: 5.5, duration: 0.35 },
    label: "Jump start",
  },
  jump_air: {
    baked: "uploads/locomotion/falling_idle",
    displacement: "y",
    loop: true,
    label: "Jump air / fall",
  },
  front_flip: {
    baked: "locomotion/front flip",
    displacement: "xyz",
    rootMotion: { yPeak: 4.5, xzSpeed: 2.0, duration: 0.55 },
    label: "Double jump front flip",
  },
  // ── Harvest / charge (universal adventure) ──────────────────────────────────
  harvest: {
    baked: "uploads/action/movingHarvesting",
    displacement: "rotation",
    label: "Harvest / gather",
  },
  apply_bandage: {
    baked: "uploads/action/crafting",
    displacement: "rotation",
    label: "Bandage / reload kneel",
  },
  plant_seed: {
    baked: "uploads/action/crafting",
    displacement: "rotation",
    label: "Bandage / reload (alias)",
  },
  sprint_start: {
    baked: "uploads_2026_06/locomotion/crouched to sprinting",
    displacement: "xz",
    rootMotion: { xzSpeed: 2.2, duration: 0.4 },
    label: "Charge start",
  },
  // Shield smash (torch_run) — forward bash + high-MM dash (not locomotion).
  torch_run: {
    baked: "locomotion/torch_run",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.5, duration: 0.55 },
    label: "Shield smash (torch_run)",
  },
  shield_bash: {
    baked: "locomotion/torch_run",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.5, duration: 0.55 },
    label: "Shield smash",
  },
  shield_smash: {
    baked: "locomotion/torch_run",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.5, duration: 0.55 },
    label: "Shield smash",
  },

  // ── Combat traversal / swing ────────────────────────────────────────────────
  weapon_swing: {
    baked: "action/heavy_weapon_swing",
    displacement: "xz",
    rootMotion: { xzSpeed: 2.8, duration: 0.35 },
    label: "Heavy swing",
  },
  sword_dash_attack: {
    baked: "sword/great sword slide attack",
    displacement: "xz",
    rootMotion: { xzSpeed: 4.2, duration: 0.42 },
    label: "Dash strike",
  },
  // Finisher / jump / air attack — race GLB `attack` (~2.33s).
  finisher: {
    baked: "combat/finisher",
    displacement: "xyz",
    rootMotion: { yPeak: -1.4, xzSpeed: 2.8, duration: 0.55 },
    label: "Finisher / air attack (2.33s)",
  },
  attack_finisher: {
    baked: "combat/finisher",
    displacement: "xyz",
    rootMotion: { yPeak: -1.4, xzSpeed: 2.8, duration: 0.55 },
    label: "Finisher",
  },
  air_attack: {
    baked: "combat/finisher",
    displacement: "xyz",
    rootMotion: { yPeak: -1.4, xzSpeed: 2.8, duration: 0.55 },
    label: "Air attack",
  },
  jump_attack: {
    baked: "combat/finisher",
    displacement: "xyz",
    rootMotion: { yPeak: -1.4, xzSpeed: 2.8, duration: 0.55 },
    label: "Jump attack",
  },
  // Longer run-jump lead-in for optional blend / charge skills.
  run_jump_attack: {
    baked: "uploads_2026_06/combat/melee run jump attack",
    displacement: "xyz",
    rootMotion: { yPeak: -2.2, xzSpeed: 3.5, duration: 0.55 },
    label: "Run jump attack (full lead-in)",
  },

  // ── Dodge rolls ─────────────────────────────────────────────────────────────
  // Air dodge (Key G) — last 1.8s of clip; 1.5s invuln with 0.1s enter/exit.
  aerial_evade: {
    baked: "locomotion/aerial_evade",
    displacement: "xyz",
    rootMotion: { yPeak: 0.4, xzSpeed: 2.8, duration: 0.55 },
    label: "Aerial evade (air dodge)",
  },
  // Universal directional dodges (all characters) — double-tap WASD.
  dodge_fwd: {
    baked: "locomotion/dodge_fwd",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.2, duration: 0.45 },
    label: "Dodge forward (1.0s)",
  },
  dodge_back: {
    baked: "locomotion/dodge_back",
    displacement: "xz",
    rootMotion: { xzSpeed: 4.4, duration: 0.55 },
    label: "Dodge back (1.6s)",
  },
  dodge_l: {
    baked: "locomotion/dodge_l",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.0, duration: 0.45 },
    label: "Dodge left (1.0s)",
  },
  dodge_r: {
    baked: "locomotion/dodge_r",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.0, duration: 0.45 },
    label: "Dodge right (1.0s)",
  },
  // Aliases
  dodge_roll_f: {
    baked: "locomotion/dodge_fwd",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.2, duration: 0.45 },
    label: "Dodge forward",
  },
  dodge_roll_b: {
    baked: "locomotion/dodge_back",
    displacement: "xz",
    rootMotion: { xzSpeed: 4.4, duration: 0.55 },
    label: "Dodge back",
  },
  dodge_roll_l: {
    baked: "locomotion/dodge_l",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.0, duration: 0.45 },
    label: "Dodge left",
  },
  dodge_roll_r: {
    baked: "locomotion/dodge_r",
    displacement: "xz",
    rootMotion: { xzSpeed: 5.0, duration: 0.45 },
    label: "Dodge right",
  },
};

/** Loco behavior id → catalog anim key (for defaultBakedForBehavior integration). */
const BEHAVIOR_ANIM_KEY: Partial<Record<LocoBehaviorId, string>> = {
  // Jump / land
  jump_start: "jump_start",
  jump_air: "jump_air",
  double_jump: "front_flip",
  fall: "jump_air",
  land_normal: "land_normal",
  land_hard: "wall_jump_land",
  land_hurt: "land_hurt",
  land_roll: "land_roll",
  // Climb / wall
  climb: "wall_climb_loop",
  climb_short_ledge: "wall_climb",
  climb_ladder: "climb_ladder",
  mantle: "climbup_1m",
  wall_run: "wall_run",
  wall_jump: "wall_jump_start",
  wall_hang: "wall_hang_idle",
  // Water (basic locomotion for all characters)
  swim: "swim",
  tread_water: "tread_water",
  dive_in: "dive_in",
  fall_in: "fall_in",
  run_to_fall: "run_to_fall",
  run_to_dive_in: "run_to_dive_in",
  swim_to_edge: "swim_to_edge",
  // Dodge / evade
  roll_f: "dodge_fwd",
  roll_b: "dodge_back",
  roll_l: "dodge_l",
  roll_r: "dodge_r",
  aerial_evade: "aerial_evade",
  // Slide / crawl / harvest / dash (universal adventure)
  slide: "slide_start",
  crawl: "crawl",
  // Cover / sneak
  stand_to_cover: "stand_to_cover",
  cover_to_stand: "cover_to_stand",
  crouch_idle: "crouch_idle",
  sneak_l: "sneak_l",
  sneak_r: "sneak_r",
  cover_sneak_l: "cover_sneak_l",
  cover_sneak_r: "cover_sneak_r",
  harvest: "harvest",
  bandage: "apply_bandage",
  charge_start: "sprint_start",
  charge_dash: "sword_dash_attack",
};

/** Swim locomotion band keys (idle/walk/run/sprint catalog ids). */
/** Water bands — tread when still, swim when moving, swim_fast when sprinting. */
export const SWIM_ATLAS_BANDS: Record<LocoBand, string> = {
  idle: "tread_water",
  walk: "swim",
  run: "swim",
  sprint: "swim_fast",
};

/** Traversal one-shot / loop defaults (baked paths, no `.json`). */
export const TRAVERSAL_ATLAS = {
  ladder: LOCO_ATLAS_BY_KEY.climb_ladder!.baked,
  mantle: LOCO_ATLAS_BY_KEY.climbup_1m!.baked,
  wall_jump: LOCO_ATLAS_BY_KEY.wall_jump_start!.baked,
  wall_hang: LOCO_ATLAS_BY_KEY.wall_hang_idle!.baked,
  crawl: LOCO_ATLAS_BY_KEY.crawl!.baked,
  slide: LOCO_ATLAS_BY_KEY.slide_loop!.baked,
  wall_run: LOCO_ATLAS_BY_KEY.venom_wallrun!.baked,
} as const;

/** All traversal clips to warm-cache on /world character mount. */
export const TRAVERSAL_PRELOAD_PATHS: string[] = [
  ...new Set([
    TRAVERSAL_ATLAS.ladder,
    TRAVERSAL_ATLAS.mantle,
    TRAVERSAL_ATLAS.wall_jump,
    TRAVERSAL_ATLAS.wall_hang,
    TRAVERSAL_ATLAS.crawl,
    TRAVERSAL_ATLAS.slide,
    TRAVERSAL_ATLAS.wall_run,
    // Water set (basic locomotion — all characters)
    LOCO_ATLAS_BY_KEY.swim!.baked,
    LOCO_ATLAS_BY_KEY.swim_fast!.baked,
    LOCO_ATLAS_BY_KEY.tread_water!.baked,
    LOCO_ATLAS_BY_KEY.swim_to_edge!.baked,
    LOCO_ATLAS_BY_KEY.dive_in!.baked,
    LOCO_ATLAS_BY_KEY.fall_in!.baked,
    LOCO_ATLAS_BY_KEY.run_to_fall!.baked,
    LOCO_ATLAS_BY_KEY.run_to_dive_in!.baked,
    // Cover / sneak
    LOCO_ATLAS_BY_KEY.stand_to_cover!.baked,
    LOCO_ATLAS_BY_KEY.cover_to_stand!.baked,
    LOCO_ATLAS_BY_KEY.crouch_idle!.baked,
    LOCO_ATLAS_BY_KEY.sneak_l!.baked,
    LOCO_ATLAS_BY_KEY.sneak_r!.baked,
    LOCO_ATLAS_BY_KEY.cover_sneak_l!.baked,
    LOCO_ATLAS_BY_KEY.cover_sneak_r!.baked,
    LOCO_ATLAS_BY_KEY.wall_climb!.baked,
    LOCO_ATLAS_BY_KEY.wall_climb_loop!.baked,
    LOCO_ATLAS_BY_KEY.climb_short_ledge!.baked,
    LOCO_ATLAS_BY_KEY.weapon_swing!.baked,
  ]),
];

export function atlasEntryForKey(key: string): LocoAtlasEntry | undefined {
  return LOCO_ATLAS_BY_KEY[key];
}

/** Resolve a catalog anim key's atlas baked path (undefined if not in atlas). */
export function atlasBakedForKey(key: string): string | undefined {
  return LOCO_ATLAS_BY_KEY[key]?.baked;
}

/** Resolve a locomotion behavior's default baked path from the atlas. */
export function atlasBakedForBehavior(id: LocoBehaviorId): string | undefined {
  const animKey = BEHAVIOR_ANIM_KEY[id];
  if (!animKey) return undefined;
  return atlasBakedForKey(animKey);
}

/** Swim band → baked path via atlas. */
export function atlasSwimBand(band: LocoBand): string {
  const key = SWIM_ATLAS_BANDS[band];
  // Shared race-baked water set (locomotion/swim*).
  return atlasBakedForKey(key) ?? "locomotion/swim";
}

/**
 * Stairs terrain bands. Note: race GLB `ascend_stairs` is NOT stairs — it is
 * focused combat advance (walk toward target with focus on). Use descend clip
 * for both stair directions until a real ascend stairs asset lands.
 */
export const STAIRS_ATLAS = {
  up: "uploads_2026_06/locomotion/descending stairs",
  down: "uploads_2026_06/locomotion/descending stairs",
} as const;

/** Focused combat walk toward enemy (GLB name ascend_stairs). */
export const FOCUS_ADVANCE_CLIP = "uploads_2026_06/locomotion/descending stairs";