// ── Unified motion profiles (blended locomotion SSOT) ─────────────────────────
//
// Every character shares the same AnimationDirector blend model (idle→walk→run→
// sprint gait + overlay channel). Weapon / skill loadouts only change WHICH baked
// clips resolve per direction and motion phase — strafes, jumps, and attacks are
// the primary differentiators per equipped gear family.

import type { ApiWeaponId } from "./apiWeaponMatrix";
import { isRangedApiWeapon } from "./attackChain";
import {
  bakedPathForKey,
  type AnimPackId,
  type LocoBand,
  locoBakedForPack,
} from "./animDefaults";
import { locoBakedForApiWeapon } from "./apiWeaponLoco";
import type { OmniLocoDir } from "./omniLoco";

export type MotionBand = LocoBand;
export type MotionDir = OmniLocoDir;

export interface MotionBandSet {
  idle: string;
  walk: string;
  run: string;
  sprint: string;
}

export interface JumpMotionSet {
  start: string;
  air: string;
  land: string;
  doubleJump: string;
}

export type JumpPhase = keyof JumpMotionSet;

function keyOr(path: string, animKey: string): string {
  return bakedPathForKey(animKey) ?? path;
}

function bandSet(idle: string, walk: string, run: string, sprint: string): MotionBandSet {
  return { idle, walk, run, sprint };
}

/** Mixamo (MM) forward locomotion — default for melee forward arcs. */
const MM_FWD_WALK = keyOr("mixamo/locomotion/walking", "venom_walk");
const MM_FWD_RUN = keyOr("mixamo/locomotion/running", "venom_run");

/** Shared unarmed / venom forward arc (MM gait). */
const UNARMED_FWD = bandSet(
  keyOr("unarmed/fight_idle", "venom_idle"),
  MM_FWD_WALK,
  MM_FWD_RUN,
  keyOr("mixamo/locomotion/running", "sprint"),
);

/**
 * Focused walk-back (still looking at target). Prefers gs_run — focused backpedal
 * while hard-focus / soft-lock keeps facing forward at the foe.
 */
const BACK_ARC = bandSet(
  keyOr("unarmed/fight_idle", "marvel_idle"),
  keyOr("sword/great sword run", "gs_run"),
  keyOr("sword/great sword run", "gs_run"),
  keyOr("sword/great sword run", "focus_walk_back"),
);

/**
 * Unfocused left/right strafes (not aim-lock).
 * walk → strafe_*_walk (~1.0s), run/sprint → strafe_* (~0.7s).
 */
const STRAFE_LEFT = bandSet(
  keyOr("unarmed/fight_idle", "venom_idle"),
  keyOr("locomotion/left strafe walking", "strafe_left_walk"),
  keyOr("locomotion/left strafe", "strafe_left"),
  keyOr("locomotion/left strafe", "strafe_left"),
);

const STRAFE_RIGHT = bandSet(
  keyOr("unarmed/fight_idle", "venom_idle"),
  keyOr("locomotion/right strafe walking", "strafe_right_walk"),
  keyOr("locomotion/right strafe", "strafe_right"),
  keyOr("locomotion/right strafe", "strafe_right"),
);

/** 8-way rifle locomotion (full directional shooter set). */
const RIFLE_OMNI: Record<MotionDir, MotionBandSet> = {
  forward: bandSet("rifle/idle", "rifle/walk forward", "rifle/run forward", "rifle/run forward"),
  backward: bandSet("rifle/idle", "rifle/walk backward", "rifle/run backward", "rifle/run backward"),
  left: bandSet("rifle/idle", "rifle/walk left", "rifle/run left", "rifle/run left"),
  right: bandSet("rifle/idle", "rifle/walk right", "rifle/run right", "rifle/run right"),
  "forward-left": bandSet(
    "rifle/idle",
    "rifle/walk forward",
    "rifle/run forward left",
    "rifle/run forward left",
  ),
  "forward-right": bandSet(
    "rifle/idle",
    "rifle/walk forward",
    "rifle/run forward right",
    "rifle/run forward right",
  ),
  "backward-left": bandSet(
    "rifle/idle",
    "rifle/walk backward",
    "rifle/run backward left",
    "rifle/run backward left",
  ),
  "backward-right": bandSet(
    "rifle/idle",
    "rifle/walk backward",
    "rifle/run backward right",
    "rifle/run backward right",
  ),
};

/** Bow — standing run arcs (hip-fire locomotion). */
const BOW_OMNI: Record<MotionDir, MotionBandSet> = {
  forward: bandSet(
    "longbow/standing idle 01",
    "longbow/standing walk forward",
    "longbow/standing run forward",
    "longbow/standing run forward",
  ),
  backward: bandSet(
    "longbow/standing idle 01",
    "longbow/standing walk forward",
    "longbow/standing run back",
    "longbow/standing run back",
  ),
  left: bandSet(
    "longbow/standing idle 01",
    "longbow/standing walk forward",
    "longbow/standing run left",
    "longbow/standing run left",
  ),
  right: bandSet(
    "longbow/standing idle 01",
    "longbow/standing walk forward",
    "longbow/standing run right",
    "longbow/standing run right",
  ),
  "forward-left": bandSet(
    "longbow/standing idle 01",
    "longbow/standing walk forward",
    "longbow/standing run forward",
    "longbow/standing run forward",
  ),
  "forward-right": bandSet(
    "longbow/standing idle 01",
    "longbow/standing walk forward",
    "longbow/standing run forward",
    "longbow/standing run forward",
  ),
  "backward-left": bandSet(
    "longbow/standing idle 01",
    "longbow/standing walk forward",
    "longbow/standing run back",
    "longbow/standing run back",
  ),
  "backward-right": bandSet(
    "longbow/standing idle 01",
    "longbow/standing walk forward",
    "longbow/standing run back",
    "longbow/standing run back",
  ),
};

/** Crossbow — aim-walk strafe family (ADS locomotion). */
const CROSSBOW_OMNI: Record<MotionDir, MotionBandSet> = {
  forward: bandSet(
    "longbow/standing idle 01",
    "longbow/standing aim walk forward",
    "longbow/standing run forward",
    "longbow/standing run forward",
  ),
  backward: bandSet(
    "longbow/standing idle 01",
    "longbow/standing aim walk back",
    "longbow/standing run back",
    "longbow/standing run back",
  ),
  left: bandSet(
    "longbow/standing idle 01",
    "longbow/standing aim walk left",
    "longbow/standing run left",
    "longbow/standing run left",
  ),
  right: bandSet(
    "longbow/standing idle 01",
    "longbow/standing aim walk right",
    "longbow/standing run right",
    "longbow/standing run right",
  ),
  "forward-left": bandSet(
    "longbow/standing idle 01",
    "longbow/standing aim walk forward",
    "longbow/standing run forward",
    "longbow/standing run forward",
  ),
  "forward-right": bandSet(
    "longbow/standing idle 01",
    "longbow/standing aim walk forward",
    "longbow/standing run forward",
    "longbow/standing run forward",
  ),
  "backward-left": bandSet(
    "longbow/standing idle 01",
    "longbow/standing aim walk back",
    "longbow/standing run back",
    "longbow/standing run back",
  ),
  "backward-right": bandSet(
    "longbow/standing idle 01",
    "longbow/standing aim walk back",
    "longbow/standing run back",
    "longbow/standing run back",
  ),
};

/** Melee 1H — sword+shield forward, generic strafe, backpedal. */
function meleeOmni(fwd: MotionBandSet): Record<MotionDir, MotionBandSet> {
  const sideWalk = bandSet(
    fwd.idle,
    keyOr("locomotion/left strafe walking", "strafe_left_walk"),
    keyOr("locomotion/left strafe", "strafe_left"),
    keyOr("locomotion/left strafe", "strafe_left"),
  );
  const sideRun = bandSet(
    fwd.idle,
    keyOr("locomotion/right strafe walking", "strafe_right_walk"),
    keyOr("locomotion/right strafe", "strafe_right"),
    keyOr("locomotion/right strafe", "strafe_right"),
  );
  return {
    forward: fwd,
    "forward-left": fwd,
    "forward-right": fwd,
    backward: BACK_ARC,
    "backward-left": BACK_ARC,
    "backward-right": BACK_ARC,
    left: sideWalk,
    right: sideRun,
  };
}

const SWORD1H_FWD = bandSet(
  keyOr("sword_shield/sword and shield idle", "idle_shield"),
  MM_FWD_WALK,
  MM_FWD_RUN,
  keyOr("mixamo/locomotion/running", "sprint"),
);

const SWORD2H_FWD = bandSet(
  keyOr("sword/great sword idle", "gs_idle"),
  keyOr("sword/great sword walk", "gs_walk"),
  // gs_run is focused walk-back, not forward 2H run.
  MM_FWD_RUN,
  keyOr("mixamo/locomotion/running", "sprint"),
);

const MAGIC_FWD = bandSet(
  keyOr("magic/standing-idle", "magic_idle"),
  keyOr("magic/standing-walk-forward", "magic_walk_fwd"),
  keyOr("magic/standing-run-forward", "magic_run"),
  keyOr("magic/standing-sprint-forward", "sprint"),
);

const UNARMED_OMNI: Record<MotionDir, MotionBandSet> = {
  forward: UNARMED_FWD,
  "forward-left": UNARMED_FWD,
  "forward-right": UNARMED_FWD,
  backward: BACK_ARC,
  "backward-left": BACK_ARC,
  "backward-right": BACK_ARC,
  left: STRAFE_LEFT,
  right: STRAFE_RIGHT,
};

const JUMP_UNARMED: JumpMotionSet = {
  start: keyOr("uploads/locomotion/jump_forward", "jump_start"),
  air: keyOr("locomotion/jump", "jump_air"),
  land: keyOr("uploads/locomotion/stop_walking", "land_normal"),
  doubleJump: keyOr("locomotion/front flip", "front_flip"),
};

const JUMP_VENOM: JumpMotionSet = {
  start: keyOr("venom/jump-start", "venom_jump_start"),
  air: keyOr("venom/jump-fall", "venom_jump_fall"),
  land: keyOr("venom/jump-land", "venom_jump_land"),
  doubleJump: keyOr("locomotion/front flip", "front_flip"),
};

const JUMP_MARVEL: JumpMotionSet = {
  start: keyOr("marvel/jump-start", "marvel_jump_start"),
  air: keyOr("marvel/jump-fall", "marvel_jump_fall"),
  land: keyOr("marvel/jump-land", "marvel_jump_land"),
  doubleJump: keyOr("locomotion/front flip", "front_flip"),
};

type OmniTable = Record<MotionDir, MotionBandSet>;

function omniForWeapon(apiId: ApiWeaponId | undefined): OmniTable {
  switch (apiId) {
    case "GUN":
      return RIFLE_OMNI;
    case "BOW":
      return BOW_OMNI;
    case "CROSSBOW":
      return CROSSBOW_OMNI;
    case "GREATSWORD":
    case "SPEAR":
      return meleeOmni(SWORD2H_FWD);
    case "STAFF":
    case "WAND":
    case "TOME":
      return meleeOmni(MAGIC_FWD);
    case "SWORD":
    case "SHIELD":
    case "AXE":
    case "GREATAXE":
    case "HAMMER":
    case "MACE":
    case "DAGGER":
    case "SCYTHE":
      return meleeOmni(SWORD1H_FWD);
    default:
      return UNARMED_OMNI;
  }
}

function jumpForWeapon(apiId: ApiWeaponId | undefined): JumpMotionSet {
  switch (apiId) {
    case "GUN":
    case "BOW":
    case "CROSSBOW":
      return JUMP_MARVEL;
    case "STAFF":
    case "WAND":
    case "TOME":
      return JUMP_VENOM;
    default:
      return JUMP_UNARMED;
  }
}

/**
 * Resolve omnidirectional locomotion for an equipped API weapon + gait band.
 * Falls back to pack defaults when a direction table is missing an entry.
 */
export function resolveMotionOmniBaked(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
  band: MotionBand,
  dir: MotionDir,
): string {
  const apiId = apiWeaponId?.toUpperCase() as ApiWeaponId | undefined;
  const table = omniForWeapon(apiId);
  const set = table[dir];
  if (set?.[band]) return set[band];
  // Ranged kiting: backward arcs always use backpedal / ADS-back clips.
  if (isRangedApiWeapon(apiWeaponId) && dir.includes("backward") && table.backward?.[band]) {
    return table.backward[band];
  }
  // Melee advance: forward arcs prefer MM gait when the table has no entry.
  if (
    !isRangedApiWeapon(apiWeaponId) &&
    (dir === "forward" || dir.startsWith("forward")) &&
    UNARMED_FWD[band]
  ) {
    return UNARMED_FWD[band];
  }
  return locoBakedForApiWeapon(apiWeaponId, band, pack);
}

/** Pack-only omni (no equipped weapon) — unarmed venom/marvel/strafe table. */
export function resolveMotionOmniForPack(
  pack: AnimPackId,
  band: MotionBand,
  dir: MotionDir,
): string {
  // Mage / staff pack: forward walk must be magic_walk_fwd even without API weapon id.
  if (pack === "magic") {
    const table = meleeOmni(MAGIC_FWD);
    const set = table[dir];
    if (set?.[band]) return set[band];
    return locoBakedForPack(pack, band);
  }
  const set = UNARMED_OMNI[dir];
  if (set?.[band]) return set[band];
  return locoBakedForPack(pack, band);
}

/** Jump phase clips for the equipped weapon family. */
export function resolveJumpMotionForWeapon(
  apiWeaponId: string | null | undefined,
  phase: JumpPhase,
): string {
  const apiId = apiWeaponId?.toUpperCase() as ApiWeaponId | undefined;
  return jumpForWeapon(apiId)[phase];
}

/** Gait band set used to bootstrap AnimationDirector forward clips. */
export function forwardMotionBandsForWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
): MotionBandSet {
  const apiId = apiWeaponId?.toUpperCase() as ApiWeaponId | undefined;
  // Mage pack / staff family: walk is always magic_walk_fwd.
  if (!apiId && pack === "magic") {
    return { ...MAGIC_FWD };
  }
  if (
    apiId === "STAFF" ||
    apiId === "WAND" ||
    apiId === "TOME"
  ) {
    return { ...MAGIC_FWD };
  }
  const fwd = omniForWeapon(apiId).forward;
  return {
    idle: fwd.idle,
    walk: fwd.walk,
    run: fwd.run,
    sprint: fwd.sprint,
  };
}