// ── Omnidirectional locomotion clip resolver ─────────────────────────────────
//
// Maps 8-way move intent + gait band → baked clip paths for /world. Uses Venom /
// Marvel packs where they exist (verified on disk) and falls back to per-pack
// defaults from animDefaults. Consumed by GameCharacter + AnimationDirector omni
// blend mode.

import {
  type AnimPackId,
  type LocoBand,
} from "./animDefaults";
import {
  resolveMotionOmniBaked,
  resolveMotionOmniForPack,
} from "./motionProfile";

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
 * Forward arcs prefer Venom locomotion; backward arcs use Marvel backpedal;
 * pure strafe uses low-crawl / wallrun loops until dedicated strafe clips land.
 */
export function resolveOmniLocoBaked(
  pack: AnimPackId,
  band: LocoBand,
  dir: OmniLocoDir,
): string {
  return resolveMotionOmniForPack(pack, band, dir);
}

/**
 * Omni locomotion for an equipped API weapon — uses weapon MM clips as the
 * forward-arc fallback instead of generic mixamo walk while holding gear.
 */
export function resolveOmniLocoForWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
  band: LocoBand,
  dir: OmniLocoDir,
): string {
  return resolveMotionOmniBaked(apiWeaponId, pack, band, dir);
}

/** Normalized move speed 0..1 from planar velocity and nominal run speed. */
export function speed01FromPlanar(speed: number, nominal = 3.4): number {
  return Math.min(1, Math.max(0, speed / nominal));
}