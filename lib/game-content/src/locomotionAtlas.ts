// ── Locomotion atlas (CDN-verified SSOT) ───────────────────────────────────────
//
// Single source for traversal / swim / climb baked paths and synthetic root-motion
// hints. Baked Bip001 clips are rotation-only (no hip position tracks), so Y/XZ
// travel during mantles, swim-to-shore, and attack lunges is driven by the runtime
// rootMotionDriver using the `rootMotion` fields below.

import type { LocoBehaviorId } from "./locoBehaviors";
import type { LocoBand } from "./animDefaults";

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
  // ── Swim / water (no dedicated swim pack on CDN yet — uploaded stand-ins) ───
  swim: {
    baked: "uploads/locomotion/Crawling",
    displacement: "xz",
    loop: true,
    label: "Swim crawl",
  },
  swim_fast: {
    baked: "uploads/locomotion/strafe_2",
    displacement: "xz",
    loop: true,
    label: "Swim fast",
  },
  tread_water: {
    baked: "uploads/locomotion/falling_idle",
    displacement: "y",
    loop: true,
    label: "Tread water",
  },
  swim_to_edge: {
    baked: "uploads/locomotion/Getting_Up",
    displacement: "y",
    rootMotion: { yPeak: 2.4, xzSpeed: 1.1, duration: 0.85 },
    label: "Swim to edge",
  },
  dive_in: {
    baked: "uploads/locomotion/jump_forward",
    displacement: "xyz",
    rootMotion: { yPeak: -1.2, xzSpeed: 2.8, duration: 0.55 },
    label: "Dive in",
  },
  fall_in: {
    baked: "uploads/locomotion/Jumping_Down_1",
    displacement: "y",
    rootMotion: { yPeak: -3.5, duration: 0.5 },
    label: "Fall in",
  },
  run_to_fall: {
    baked: "uploads/locomotion/running",
    displacement: "xz",
    label: "Run to fall",
  },
  run_to_dive_in: {
    baked: "uploads/locomotion/jump_forward",
    displacement: "xyz",
    rootMotion: { yPeak: 0.8, xzSpeed: 3.2, duration: 0.6 },
    label: "Run to dive",
  },

  // ── Climb / mantle / ladder ─────────────────────────────────────────────────
  climb_short_ledge: {
    baked: "uploads/locomotion/Climbing_To_Top",
    displacement: "y",
    rootMotion: { yPeak: 2.0, xzSpeed: 1.4, duration: 0.75 },
    label: "Vault ledge",
  },
  wall_climb: {
    baked: "uploads/locomotion/treeclimbing",
    displacement: "y",
    loop: true,
    label: "Wall climb loop",
  },
  climb_ladder: {
    baked: "uploads/locomotion/Climbing_Ladder",
    displacement: "y",
    loop: true,
    label: "Ladder climb",
  },
  climb_to_top: {
    baked: "uploads/locomotion/Climbing_To_Top",
    displacement: "y",
    rootMotion: { yPeak: 2.8, xzSpeed: 1.6, duration: 1.0 },
    label: "Mantle",
  },
  climbup_1m: {
    baked: "locomotion/climbing_to_top",
    displacement: "y",
    rootMotion: { yPeak: 2.2, xzSpeed: 1.2, duration: 0.9 },
    label: "Climb up 1m",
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
  wall_jump_start: {
    baked: "uploads/locomotion/Jump_From_Wall",
    displacement: "xyz",
    rootMotion: { yPeak: 4.5, xzSpeed: 3.5, duration: 0.35 },
    label: "Wall jump",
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
  crawl: {
    baked: "uploads/locomotion/Crawling",
    displacement: "xz",
    loop: true,
    label: "Crawl",
  },
  slide_start: {
    baked: "uploads/locomotion/trip_Running_Slide",
    displacement: "xz",
    loop: true,
    label: "Slide",
  },
  slide_loop: {
    baked: "uploads/locomotion/trip_Running_Slide",
    displacement: "xz",
    loop: true,
  },
  slide_exit: {
    baked: "uploads/locomotion/Getting_Up",
    displacement: "y",
    rootMotion: { yPeak: 0.6, duration: 0.4 },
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

  // ── Dodge rolls ─────────────────────────────────────────────────────────────
  dodge_roll_f: {
    baked: "locomotion/dodging",
    displacement: "xz",
    rootMotion: { xzSpeed: 3.4, duration: 0.38 },
  },
  dodge_roll_b: {
    baked: "uploads/locomotion/Standing_Dodge_Backward",
    displacement: "xz",
    rootMotion: { xzSpeed: 3.0, duration: 0.38 },
  },
  dodge_roll_l: {
    baked: "venom/dash-left",
    displacement: "xz",
    rootMotion: { xzSpeed: 3.2, duration: 0.28 },
  },
  dodge_roll_r: {
    baked: "venom/dash-right",
    displacement: "xz",
    rootMotion: { xzSpeed: 3.2, duration: 0.28 },
  },
};

/** Loco behavior id → catalog anim key (for defaultBakedForBehavior integration). */
const BEHAVIOR_ANIM_KEY: Partial<Record<LocoBehaviorId, string>> = {
  climb: "wall_climb",
  climb_short_ledge: "climb_short_ledge",
  climb_ladder: "climb_ladder",
  mantle: "climb_to_top",
  wall_run: "wall_run",
  wall_jump: "wall_jump_start",
  wall_hang: "wall_hang_idle",
  swim: "swim",
  tread_water: "tread_water",
  dive_in: "dive_in",
  fall_in: "fall_in",
  run_to_fall: "run_to_fall",
  run_to_dive_in: "run_to_dive_in",
  swim_to_edge: "swim_to_edge",
  roll_f: "dodge_roll_f",
  roll_b: "dodge_roll_b",
  roll_l: "dodge_roll_l",
  roll_r: "dodge_roll_r",
};

/** Swim locomotion band keys (idle/walk/run/sprint catalog ids). */
export const SWIM_ATLAS_BANDS: Record<LocoBand, string> = {
  idle: "tread_water",
  walk: "swim",
  run: "swim_fast",
  sprint: "swim_fast",
};

/** Traversal one-shot / loop defaults (baked paths, no `.json`). */
export const TRAVERSAL_ATLAS = {
  ladder: LOCO_ATLAS_BY_KEY.climb_ladder!.baked,
  mantle: LOCO_ATLAS_BY_KEY.climb_to_top!.baked,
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
    LOCO_ATLAS_BY_KEY.swim!.baked,
    LOCO_ATLAS_BY_KEY.swim_fast!.baked,
    LOCO_ATLAS_BY_KEY.tread_water!.baked,
    LOCO_ATLAS_BY_KEY.swim_to_edge!.baked,
    LOCO_ATLAS_BY_KEY.wall_climb!.baked,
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
  return atlasBakedForKey(key) ?? "uploads/locomotion/Crawling";
}

/** Stairs locomotion bands (uploaded 2026-06 pack). */
export const STAIRS_ATLAS = {
  up: "uploads_2026_06/locomotion/descending stairs",
  down: "uploads_2026_06/locomotion/descending stairs",
} as const;