// ── Omnidirectional locomotion clip resolver ─────────────────────────────────
//
// Maps 8-way move intent + gait band + crouch → baked clip paths for /world.
// Source art: D:\Games\Models\_anim_packs\{pistol,greatsword,sword_shield,magic_loco,longbow,locomotion}
// Baked kebab (or 8way spaced) under /anims/baked. One director blends gait bands;
// this file only picks which clip sits in each band.

import { locoBakedForApiWeapon } from "./apiWeaponLoco";
import {
  type AnimPackId,
  type LocoBand,
  locoBakedForPack,
} from "./animDefaults";

/** Eight-way locomotion facing (character-local: +Z forward, +X right). */
export type OmniLocoDir =
  | "forward"
  | "forward-left"
  | "forward-right"
  | "backward"
  | "backward-left"
  | "backward-right"
  | "left"
  | "right";

export type OmniLocoOpts = {
  crouch?: boolean;
};

/** Shared 8-way + crouch fallback (locomotion_8way bake of `_anim_packs/locomotion`). */
const E8 = {
  idle: "locomotion_8way/idle",
  crouchIdle: "locomotion_8way/idle crouching",
  walk: {
    forward: "locomotion_8way/walk forward",
    "forward-left": "locomotion_8way/walk forward left",
    "forward-right": "locomotion_8way/walk forward right",
    backward: "locomotion_8way/walk backward",
    "backward-left": "locomotion_8way/walk backward left",
    "backward-right": "locomotion_8way/walk backward right",
    left: "locomotion_8way/walk left",
    right: "locomotion_8way/walk right",
  } satisfies Record<OmniLocoDir, string>,
  walkCrouch: {
    forward: "locomotion_8way/walk crouching forward",
    "forward-left": "locomotion_8way/walk crouching forward left",
    "forward-right": "locomotion_8way/walk crouching forward right",
    backward: "locomotion_8way/walk crouching backward",
    "backward-left": "locomotion_8way/walk crouching backward left",
    "backward-right": "locomotion_8way/walk crouching backward right",
    left: "locomotion_8way/walk crouching left",
    right: "locomotion_8way/walk crouching right",
  } satisfies Record<OmniLocoDir, string>,
  run: {
    forward: "locomotion_8way/run forward",
    "forward-left": "locomotion_8way/run forward left",
    "forward-right": "locomotion_8way/run forward right",
    backward: "locomotion_8way/run backward",
    "backward-left": "locomotion_8way/run backward left",
    "backward-right": "locomotion_8way/run backward right",
    left: "locomotion_8way/run left",
    right: "locomotion_8way/run right",
  } satisfies Record<OmniLocoDir, string>,
  sprint: {
    forward: "locomotion_8way/sprint forward",
    "forward-left": "locomotion_8way/sprint forward left",
    "forward-right": "locomotion_8way/sprint forward right",
    backward: "locomotion_8way/sprint backward",
    "backward-left": "locomotion_8way/sprint backward left",
    "backward-right": "locomotion_8way/sprint backward right",
    left: "locomotion_8way/sprint left",
    right: "locomotion_8way/sprint right",
  } satisfies Record<OmniLocoDir, string>,
} as const;

type DirTable = Partial<Record<LocoBand, Partial<Record<OmniLocoDir, string>>>> & {
  crouchIdle?: string;
  crouchEnter?: string;
  crouchExit?: string;
  crouchMove?: Partial<Record<OmniLocoDir, string>>;
};

/**
 * Pack-owned clips first; missing dirs fall back to locomotion_8way.
 * Paths match baked filenames (kebab except locomotion_8way spaces).
 */
const PACK_OMNI: Record<AnimPackId, DirTable> = {
  pistol: {
    idle: { forward: "pistol/pistol-idle" },
    walk: {
      forward: "pistol/pistol-walk",
      "forward-left": "pistol/pistol-walk-arc",
      "forward-right": "pistol/pistol-walk-arc",
      backward: "pistol/pistol-walk-backward",
      "backward-left": "pistol/pistol-walk-backward-arc",
      "backward-right": "pistol/pistol-walk-backward-arc",
      left: "pistol/pistol-strafe",
      right: "pistol/pistol-strafe-2",
    },
    run: {
      forward: "pistol/pistol-run",
      "forward-left": "pistol/pistol-run-arc",
      "forward-right": "pistol/pistol-run-arc",
      backward: "pistol/pistol-run-backward",
      "backward-left": "pistol/pistol-run-backward-arc",
      "backward-right": "pistol/pistol-run-backward-arc",
      left: "pistol/pistol-strafe",
      right: "pistol/pistol-strafe-2",
    },
    sprint: {
      forward: "pistol/pistol-run",
      "forward-left": "pistol/pistol-run-arc",
      "forward-right": "pistol/pistol-run-arc",
      backward: "pistol/pistol-run-backward",
      left: "pistol/pistol-strafe",
      right: "pistol/pistol-strafe-2",
    },
    crouchIdle: "pistol/pistol-kneeling-idle",
    crouchEnter: "pistol/pistol-stand-to-kneel",
    crouchExit: "pistol/pistol-kneel-to-stand",
  },
  "2h_melee": {
    idle: { forward: "2h_melee/great-sword-idle" },
    walk: {
      forward: "2h_melee/great-sword-walk",
      left: "2h_melee/great-sword-strafe",
      right: "2h_melee/great-sword-strafe-2",
    },
    run: {
      forward: "2h_melee/great-sword-run",
      left: "2h_melee/great-sword-strafe-3",
      right: "2h_melee/great-sword-strafe-4",
    },
    sprint: { forward: "2h_melee/great-sword-run" },
    crouchIdle: "2h_melee/great-sword-crouching",
  },
  sword_shield: {
    idle: { forward: "sword_shield/sword-and-shield-idle" },
    walk: {
      left: "sword_shield/sword-and-shield-strafe",
      right: "sword_shield/sword-and-shield-strafe-2",
    },
    run: {
      forward: "sword_shield/sword-and-shield-run",
      left: "sword_shield/sword-and-shield-strafe",
      right: "sword_shield/sword-and-shield-strafe-2",
    },
    sprint: { forward: "sword_shield/sword-and-shield-run" },
  },
  magic: {
    idle: { forward: "magic/standing-idle" },
    walk: {
      forward: "magic/standing-walk-forward",
      backward: "magic/standing-walk-back",
      left: "magic/standing-walk-left",
      right: "magic/standing-walk-right",
    },
    run: {
      forward: "magic/standing-run-forward",
      backward: "magic/standing-run-back",
      left: "magic/standing-run-left",
      right: "magic/standing-run-right",
    },
    sprint: { forward: "magic/standing-sprint-forward" },
  },
  longbow: {
    idle: { forward: "longbow/standing-idle-01" },
    walk: {
      forward: "longbow/standing-walk-forward",
      backward: "longbow/standing-walk-back",
      left: "longbow/standing-walk-left",
      right: "longbow/standing-walk-right",
    },
    run: {
      forward: "longbow/standing-run-forward",
      backward: "longbow/standing-run-back",
      left: "longbow/standing-run-left",
      right: "longbow/standing-run-right",
    },
    sprint: { forward: "longbow/standing-run-forward" },
  },
  rifle: {
    idle: { forward: "rifle/rifle-aiming-idle" },
    walk: {
      forward: "rifle/walking",
      backward: "rifle/walking-backwards",
      left: "rifle/strafe-left",
      right: "rifle/strafe-right",
    },
    run: {
      forward: "rifle/rifle-run",
      backward: "rifle/run-backward",
      left: "rifle/run-left",
      right: "rifle/run-right",
    },
    sprint: { forward: "rifle/rifle-run" },
    crouchIdle: "rifle/idle-crouching",
  },
  unarmed: {},
};

function eightWay(band: LocoBand, dir: OmniLocoDir, crouch: boolean): string {
  if (crouch) {
    if (band === "idle") return E8.crouchIdle;
    return E8.walkCrouch[dir];
  }
  if (band === "idle") return E8.idle;
  if (band === "sprint") return E8.sprint[dir];
  if (band === "run") return E8.run[dir];
  return E8.walk[dir];
}

function packBandRel(pack: AnimPackId, band: LocoBand): string {
  return locoBakedForPack(pack, band);
}

function resolveDirBand(
  pack: AnimPackId,
  band: LocoBand,
  dir: OmniLocoDir,
  crouch: boolean,
): string {
  const table = PACK_OMNI[pack];
  if (crouch) {
    if (band === "idle" || dir === "forward") {
      return table?.crouchIdle ?? eightWay("idle", dir, true);
    }
    return table?.crouchMove?.[dir] ?? eightWay(band, dir, true);
  }
  const packDir = table?.[band]?.[dir];
  if (packDir) return packDir;
  if (dir === "forward") return packBandRel(pack, band);
  return eightWay(band, dir, false);
}

/** Classify a character-local move vector into one of 8 locomotion sectors. */
export function classifyOmniDir(lx: number, lz: number): OmniLocoDir {
  if (Math.hypot(lx, lz) < 0.08) return "forward";
  const ang = Math.atan2(lx, lz);
  const deg = (ang * 180) / Math.PI;
  if (deg >= -22.5 && deg < 22.5) return "forward";
  if (deg >= 22.5 && deg < 67.5) return "forward-right";
  if (deg >= 67.5 && deg < 112.5) return "right";
  if (deg >= 112.5 && deg < 157.5) return "backward-right";
  if (deg >= 157.5 || deg < -157.5) return "backward";
  if (deg >= -157.5 && deg < -112.5) return "backward-left";
  if (deg >= -112.5 && deg < -67.5) return "left";
  return "forward-left";
}

/** Map gait axis 0..1 (AnimationDirector gait) to a locomotion band. */
export function bandFromGait(gait: number, sprinting: boolean): LocoBand {
  if (gait < 0.12) return "idle";
  if (sprinting && gait > 0.85) return "sprint";
  if (gait < 0.52) return "walk";
  return "run";
}

/** Crouch kneel-down / stand-up one-shots when the pack authored them (pistol). */
export function crouchTransitionBaked(
  pack: AnimPackId,
  kind: "enter" | "exit",
): string | undefined {
  const table = PACK_OMNI[pack];
  return kind === "enter" ? table?.crouchEnter : table?.crouchExit;
}

/**
 * Resolve the baked clip path (no `.json`) for a pack + band + direction + crouch.
 */
export function resolveOmniLocoBaked(
  pack: AnimPackId,
  band: LocoBand,
  dir: OmniLocoDir,
  opts?: OmniLocoOpts,
): string {
  return resolveDirBand(pack, band, dir, !!opts?.crouch);
}

/**
 * Omni locomotion for an equipped API weapon — forward uses weapon MM clips;
 * strafe / back / crouch use pack-owned dirs then locomotion_8way.
 */
export function resolveOmniLocoForWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
  band: LocoBand,
  dir: OmniLocoDir,
  opts?: OmniLocoOpts,
): string {
  if (opts?.crouch) {
    return resolveDirBand(pack, band, dir, true);
  }
  const isForward = dir === "forward";
  if (isForward) {
    return locoBakedForApiWeapon(apiWeaponId, band, pack);
  }
  return resolveDirBand(pack, band, dir, false);
}

/** Normalized move speed 0..1 from planar velocity and nominal run speed. */
export function speed01FromPlanar(speed: number, nominal = 3.4): number {
  return Math.min(1, Math.max(0, speed / nominal));
}
