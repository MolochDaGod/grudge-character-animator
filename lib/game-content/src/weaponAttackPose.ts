// ── Weapon attack pose profiles ───────────────────────────────────────────────
//
// Body clips animate the skeleton; the weapon mesh is parented under Bip001_R_Hand
// (or L_Hand for off-hand). Many Mixamo grips leave the blade at a weak angle for
// hit detection. Runtime re-poses the weapon mesh after the mixer so:
//   • slash weapons sit on a horizontal plane, extended toward the target
//   • thrust / spear tip points face-forward with longer reach
//   • staff tip aims slightly up toward soft-lock (bolt channel)
//
// tipAxis: local mesh axis that points toward the tip (+Z default, +Y for many
// race staffs/spears). Hit windows fire damage when the tip is extended, not on click.

import type { ApiWeaponId } from "./apiWeaponMatrix";

/** How the weapon tip should sit relative to the hand during an attack. */
export type WeaponPoseMode =
  | "slash" // horizontal level plane, extended for arc hits
  | "thrust" // tip toward face / target, longer reach
  | "overhead" // tip slightly elevated for chops / hammers
  | "staff" // tip raised forward for bolt channel
  | "none"; // no override (bow / gun / unarmed)

/** Local mesh axis that points from grip → tip (unit vector). */
export type TipAxis = "x" | "y" | "z" | "-x" | "-y" | "-z";

export interface WeaponAttackPoseProfile {
  mode: WeaponPoseMode;
  /** Meters from hand bone toward the tip direction. */
  extendM: number;
  /** Blend of face-forward vs right-side (slash arc). 0 = pure forward, 1 = pure side. */
  sideBias: number;
  /** Extra world Y lift on the tip (staff bolt / overhead). */
  tipLiftM: number;
  /** Hold duration after attack starts (s). */
  holdS: number;
  /** Soft-lock aim blend 0..1 (1 = fully aim tip at target). */
  aimLock: number;
  /**
   * Local mesh axis that points toward the blade/staff tip before pose.
   * Used with setFromUnitVectors(tipAxisVec, outDir).
   */
  tipAxis: TipAxis;
  /**
   * Hit window as fraction of holdS (0..1). Damage / knock fires once when
   * elapsed ≥ hitAt * holdS (tip is extended). Default mid-hold.
   */
  hitAt: number;
  /** AoE / contact radius (m) when the hit window fires. */
  hitRadius: number;
  /** Impulse scale for light-attack prop hits. */
  hitKnock: number;
}

function tipAxisToVec(axis: TipAxis, out: { x: number; y: number; z: number }): void {
  switch (axis) {
    case "x":
      out.x = 1; out.y = 0; out.z = 0; break;
    case "-x":
      out.x = -1; out.y = 0; out.z = 0; break;
    case "y":
      out.x = 0; out.y = 1; out.z = 0; break;
    case "-y":
      out.x = 0; out.y = -1; out.z = 0; break;
    case "-z":
      out.x = 0; out.y = 0; out.z = -1; break;
    case "z":
    default:
      out.x = 0; out.y = 0; out.z = 1; break;
  }
}

/** Resolve tipAxis to a THREE-compatible xyz (mutates `out`). */
export function writeTipAxisVector(
  axis: TipAxis,
  out: { set: (x: number, y: number, z: number) => unknown },
): void {
  const t = { x: 0, y: 0, z: 1 };
  tipAxisToVec(axis, t);
  out.set(t.x, t.y, t.z);
}

const SLASH: WeaponAttackPoseProfile = {
  mode: "slash",
  extendM: 0.48,
  sideBias: 0.28,
  tipLiftM: 0,
  holdS: 0.42,
  aimLock: 0.55,
  tipAxis: "z",
  hitAt: 0.38,
  hitRadius: 2.6,
  hitKnock: 6.5,
};

const THRUST: WeaponAttackPoseProfile = {
  mode: "thrust",
  extendM: 0.72,
  sideBias: 0.06,
  tipLiftM: 0.05,
  holdS: 0.38,
  aimLock: 0.85,
  tipAxis: "y", // many polearms: length along mesh +Y
  hitAt: 0.42,
  hitRadius: 3.0,
  hitKnock: 7.5,
};

const OVERHEAD: WeaponAttackPoseProfile = {
  mode: "overhead",
  extendM: 0.42,
  sideBias: 0.12,
  tipLiftM: 0.22,
  holdS: 0.48,
  aimLock: 0.5,
  tipAxis: "z",
  hitAt: 0.45,
  hitRadius: 2.8,
  hitKnock: 8.5,
};

const STAFF: WeaponAttackPoseProfile = {
  mode: "staff",
  extendM: 0.55,
  sideBias: 0.04,
  tipLiftM: 0.38,
  holdS: 0.55,
  aimLock: 0.9,
  tipAxis: "y", // race staffs usually run along +Y
  hitAt: 0.35,
  hitRadius: 2.4,
  hitKnock: 4.0,
};

const NONE: WeaponAttackPoseProfile = {
  mode: "none",
  extendM: 0,
  sideBias: 0,
  tipLiftM: 0,
  holdS: 0,
  aimLock: 0,
  tipAxis: "z",
  hitAt: 0.5,
  hitRadius: 0,
  hitKnock: 0,
};

/** Charge / dash slash — longer hold, more side extension (existing dash feel). */
export const DASH_SLASH_POSE: WeaponAttackPoseProfile = {
  mode: "slash",
  extendM: 0.52,
  sideBias: 0.32,
  tipLiftM: 0,
  holdS: 1.15,
  aimLock: 0.4,
  tipAxis: "z",
  hitAt: 0.55, // arrival AoE near end of dash hold
  hitRadius: 3.6,
  hitKnock: 9.0,
};

/**
 * Mesh-name hints → tip axis override (race equipment naming).
 * Applied on top of the API weapon profile when collecting weapons.
 */
export function tipAxisForMeshName(name: string, fallback: TipAxis = "z"): TipAxis {
  const n = name.toLowerCase();
  if (/staff|spear|pole|lance|pike|halberd/.test(n)) return "y";
  if (/bow|crossbow|gun|rifle|pistol/.test(n)) return "z";
  if (/sword|blade|axe|hammer|mace|dagger|scythe|great/.test(n)) return "z";
  return fallback;
}

const BY_API: Partial<Record<ApiWeaponId, WeaponAttackPoseProfile>> = {
  SWORD: SLASH,
  DAGGER: { ...SLASH, extendM: 0.32, holdS: 0.32, sideBias: 0.18, hitRadius: 2.1, hitKnock: 5.0 },
  MACE: OVERHEAD,
  SHIELD: NONE, // bash uses body motion, not blade tip
  SPEAR: THRUST,
  GREATSWORD: { ...SLASH, extendM: 0.62, holdS: 0.55, sideBias: 0.35, hitRadius: 3.2, hitKnock: 8.0 },
  AXE: OVERHEAD,
  GREATAXE: { ...OVERHEAD, extendM: 0.55, holdS: 0.55, hitRadius: 3.0, hitKnock: 9.0 },
  HAMMER: OVERHEAD,
  SCYTHE: { ...SLASH, extendM: 0.58, sideBias: 0.42, tipLiftM: 0.08, tipAxis: "y", hitRadius: 3.1 },
  BOW: NONE,
  CROSSBOW: NONE,
  GUN: NONE,
  STAFF: STAFF,
  WAND: { ...STAFF, extendM: 0.4, tipLiftM: 0.28, hitRadius: 2.2 },
  TOME: NONE,
};

/**
 * Pose profile for light attacks / skills for an equipped API weapon.
 * Returns `none` for unknown / empty weapons.
 */
export function weaponAttackPoseForApi(
  apiWeaponId: string | null | undefined,
): WeaponAttackPoseProfile {
  if (!apiWeaponId) return NONE;
  return BY_API[apiWeaponId.toUpperCase() as ApiWeaponId] ?? SLASH;
}

/** True when the profile should drive a runtime mesh override. */
export function weaponPoseActive(p: WeaponAttackPoseProfile): boolean {
  return p.mode !== "none" && p.extendM > 0 && p.holdS > 0;
}

/** Seconds from attack start until the hit window opens. */
export function weaponHitDelayS(p: WeaponAttackPoseProfile): number {
  if (!weaponPoseActive(p) && p.hitRadius <= 0) return 0.12;
  return Math.max(0.05, p.holdS * Math.min(1, Math.max(0, p.hitAt)));
}
