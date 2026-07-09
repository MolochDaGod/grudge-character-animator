/**
 * Per-weapon grip / IK weights — tuned against stance aim-idle clips + verify-weapon-seating.
 * Anim packs already pose both hands; IK only glues the support wrist to foregrip and
 * applies wrist roll so palms wrap the mesh instead of fighting the clip.
 */
import type { WeaponKind } from "./weapons";

export interface WeaponGripProfile {
  /** Blend support-hand IK while ADS / aim-idle (0 = trust clip only). */
  supportIkAim: number;
  /** Blend support-hand IK during locomotion / hip fire. */
  supportIkLoco: number;
  /** Wrist roll on support (left) hand after IK (+deg). */
  handRollLeftDeg: number;
  /** Wrist roll on weapon (right) hand after attach (−deg). */
  handRollRightDeg: number;
  /** Multiplier on baseAimIkStrength — torso-only aim, not arms. */
  aimIkMul: number;
}

const GRIP_BY_KIND: Record<WeaponKind, WeaponGripProfile> = {
  pistol: {
    supportIkAim: 0,
    supportIkLoco: 0,
    handRollLeftDeg: 0,
    handRollRightDeg: -42,
    aimIkMul: 0.35,
  },
  shotgun: {
    supportIkAim: 0.62,
    supportIkLoco: 0.42,
    handRollLeftDeg: 54,
    handRollRightDeg: -54,
    aimIkMul: 0.4,
  },
  rifle: {
    supportIkAim: 0.58,
    supportIkLoco: 0.38,
    handRollLeftDeg: 56,
    handRollRightDeg: -56,
    aimIkMul: 0.42,
  },
  sniper: {
    supportIkAim: 0.55,
    supportIkLoco: 0.36,
    handRollLeftDeg: 56,
    handRollRightDeg: -56,
    aimIkMul: 0.45,
  },
  rpg: {
    supportIkAim: 0.58,
    supportIkLoco: 0.38,
    handRollLeftDeg: 56,
    handRollRightDeg: -56,
    aimIkMul: 0.4,
  },
  bow: {
    supportIkAim: 0,
    supportIkLoco: 0,
    handRollLeftDeg: 0,
    handRollRightDeg: -38,
    aimIkMul: 0.3,
  },
  crossbow: {
    supportIkAim: 0.5,
    supportIkLoco: 0.34,
    handRollLeftDeg: 52,
    handRollRightDeg: -52,
    aimIkMul: 0.4,
  },
  throwable: {
    supportIkAim: 0,
    supportIkLoco: 0,
    handRollLeftDeg: 0,
    handRollRightDeg: 0,
    aimIkMul: 0,
  },
};

export function weaponGripProfile(kind: WeaponKind): WeaponGripProfile {
  return GRIP_BY_KIND[kind];
}

export function supportIkWeight(
  profile: WeaponGripProfile,
  aiming: boolean,
): number {
  return aiming ? profile.supportIkAim : profile.supportIkLoco;
}