// ── Omnidirectional locomotion clip resolver ─────────────────────────────────
//
// Maps 8-way move intent + gait band → baked clip paths for /world.
// Uses per-pack Mixamo direction clips (longbow backpedal, locomotion strafe, etc.).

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

type OmniDirRels = {
  walkBack: string;
  runBack: string;
  strafeLeft: string;
  strafeRight: string;
};

/** Directional locomotion rel paths per baked pack (CDN-verified Mixamo clips). */
const OMNI_DIR_BY_PACK: Record<AnimPackId, OmniDirRels> = {
  unarmed: {
    walkBack: "longbow/standing walk back",
    runBack: "longbow/standing aim walk back",
    strafeLeft: "locomotion/left strafe walking",
    strafeRight: "locomotion/right strafe walking",
  },
  magic: {
    walkBack: "longbow/standing walk back",
    runBack: "longbow/standing aim walk back",
    strafeLeft: "locomotion/left strafe walking",
    strafeRight: "locomotion/right strafe walking",
  },
  sword_shield: {
    walkBack: "longbow/standing walk back",
    runBack: "longbow/standing aim walk back",
    strafeLeft: "locomotion/left strafe walking",
    strafeRight: "locomotion/right strafe walking",
  },
  longbow: {
    walkBack: "longbow/standing walk back",
    runBack: "longbow/standing run back",
    strafeLeft: "longbow/standing walk left",
    strafeRight: "longbow/standing walk right",
  },
  rifle: {
    walkBack: "rifle/walk backward",
    runBack: "rifle/run backward",
    strafeLeft: "rifle/walk forward",
    strafeRight: "rifle/walk forward",
  },
  pistol: {
    walkBack: "pistol/pistol walk backward",
    runBack: "pistol/pistol run backward",
    strafeLeft: "pistol/pistol strafe",
    strafeRight: "pistol/pistol strafe",
  },
};

function packBandRel(pack: AnimPackId, band: LocoBand): string {
  return locoBakedForPack(pack, band);
}

function resolveDirBand(pack: AnimPackId, band: LocoBand, dir: OmniLocoDir): string {
  const dirs = OMNI_DIR_BY_PACK[pack];
  const fwd = packBandRel(pack, band);

  switch (dir) {
    case "backward":
      return band === "idle" ? packBandRel(pack, "idle") : dirs.runBack || dirs.walkBack || fwd;
    case "backward-left":
    case "backward-right":
      return band === "idle" ? packBandRel(pack, "idle") : dirs.runBack || dirs.walkBack || fwd;
    case "left":
      return band === "idle" ? packBandRel(pack, "idle") : dirs.strafeLeft || fwd;
    case "right":
      return band === "idle" ? packBandRel(pack, "idle") : dirs.strafeRight || fwd;
    case "forward-left":
      return band === "idle" ? packBandRel(pack, "idle") : dirs.strafeLeft || fwd;
    case "forward-right":
      return band === "idle" ? packBandRel(pack, "idle") : dirs.strafeRight || fwd;
    default:
      return fwd;
  }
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

/**
 * Resolve the baked clip path (no `.json`) for a pack + band + direction.
 */
export function resolveOmniLocoBaked(
  pack: AnimPackId,
  band: LocoBand,
  dir: OmniLocoDir,
): string {
  return resolveDirBand(pack, band, dir);
}

/**
 * Omni locomotion for an equipped API weapon — forward arc uses weapon MM clips;
 * strafe/back use pack direction fallbacks.
 */
export function resolveOmniLocoForWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
  band: LocoBand,
  dir: OmniLocoDir,
): string {
  const isForward =
    dir === "forward" || dir === "forward-left" || dir === "forward-right";
  if (isForward) {
    return locoBakedForApiWeapon(apiWeaponId, band, pack);
  }
  return resolveDirBand(pack, band, dir);
}

/** Normalized move speed 0..1 from planar velocity and nominal run speed. */
export function speed01FromPlanar(speed: number, nominal = 3.4): number {
  return Math.min(1, Math.max(0, speed / nominal));
}