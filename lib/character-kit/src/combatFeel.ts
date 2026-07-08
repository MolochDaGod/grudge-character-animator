/**
 * TPS combat-feel helpers — per-weapon camera shake, procedural weapon sway,
 * and gait caps while aiming. Shared by arpg-game; weapon kinds mirror
 * `weapons.ts`.
 */
import type { WeaponKind } from "./weapons";

/** Per-weapon camera-shake profile (trauma model amplitudes + decay). */
export interface ShakeProfile {
  /** Trauma added per shot at recoilScale 1 (before weapon multiplier). */
  perShot: number;
  /** Trauma units/sec linear decay. */
  decay: number;
  /** Full-trauma screen-space translate amplitude (world units). */
  trans: number;
  /** Full-trauma view roll (radians). */
  roll: number;
  /** Scale directional recoil yaw into shake translate X (couples kick direction). */
  recoilYawCouple: number;
  /** Primary noise frequency multiplier. */
  freq: number;
}

const DEFAULT_SHAKE: ShakeProfile = {
  perShot: 0.32,
  decay: 2.8,
  trans: 0.14,
  roll: 0.035,
  recoilYawCouple: 0.35,
  freq: 1,
};

const SHAKE_BY_KIND: Partial<Record<WeaponKind, ShakeProfile>> = {
  pistol: {
    perShot: 0.22,
    decay: 3.4,
    trans: 0.09,
    roll: 0.022,
    recoilYawCouple: 0.45,
    freq: 1.1,
  },
  shotgun: {
    perShot: 0.55,
    decay: 2.2,
    trans: 0.22,
    roll: 0.055,
    recoilYawCouple: 0.25,
    freq: 0.85,
  },
  rifle: {
    perShot: 0.3,
    decay: 2.9,
    trans: 0.13,
    roll: 0.032,
    recoilYawCouple: 0.4,
    freq: 1,
  },
  sniper: {
    perShot: 0.62,
    decay: 1.9,
    trans: 0.2,
    roll: 0.048,
    recoilYawCouple: 0.55,
    freq: 0.75,
  },
  rpg: {
    perShot: 0.7,
    decay: 1.6,
    trans: 0.26,
    roll: 0.06,
    recoilYawCouple: 0.2,
    freq: 0.7,
  },
  bow: {
    perShot: 0.14,
    decay: 3.8,
    trans: 0.06,
    roll: 0.012,
    recoilYawCouple: 0.15,
    freq: 1.2,
  },
  crossbow: {
    perShot: 0.38,
    decay: 2.4,
    trans: 0.15,
    roll: 0.038,
    recoilYawCouple: 0.3,
    freq: 0.95,
  },
};

export function shakeProfileFor(kind: WeaponKind): ShakeProfile {
  return SHAKE_BY_KIND[kind] ?? DEFAULT_SHAKE;
}

/** Procedural idle sway while ADS — subtle breathing + movement bob. */
export interface WeaponSwaySample {
  pos: [number, number, number];
  rotDeg: [number, number, number];
}

export function sampleWeaponSway(
  kind: WeaponKind,
  timeSec: number,
  speed01: number,
  aiming: boolean,
): WeaponSwaySample {
  if (!aiming) {
    return { pos: [0, 0, 0], rotDeg: [0, 0, 0] };
  }

  const t = timeSec;
  const move = Math.min(1, speed01);
  const isBow = kind === "bow" || kind === "crossbow";
  const isHeavy = kind === "shotgun" || kind === "sniper" || kind === "rpg";
  const amp = isBow ? 0.55 : isHeavy ? 0.75 : 1;

  const breath = Math.sin(t * 1.75) * 0.0025 * amp;
  const swayY = Math.sin(t * 2.35 + 0.4) * 0.0035 * amp * (1 + move * 0.35);
  const swayZ = Math.cos(t * 1.55) * 0.002 * amp;
  const swayX = Math.sin(t * 3.1) * 0.0015 * amp * move;

  const pitch = Math.sin(t * 2.05) * 0.35 * amp * (1 + move * 0.25);
  const yaw = Math.cos(t * 1.85 + 1.1) * 0.22 * amp;
  const roll = Math.sin(t * 2.6) * 0.18 * amp;

  // Bow: slight draw tension — pull weapon toward chest while aiming still.
  const drawPull = isBow ? -0.012 - Math.sin(t * 1.2) * 0.004 : 0;

  return {
    pos: [swayX, breath + swayY, swayZ + drawPull],
    rotDeg: [pitch, yaw, roll],
  };
}

/**
 * Cap locomotion gait while ADS — TPS best practice: no full sprint body while
 * sighted in. Returns damped gait target in 0..1.
 */
export function gaitTargetWhileAiming(
  rawGait: number,
  aiming: boolean,
  kind: WeaponKind | null,
): number {
  if (!aiming) return rawGait;
  const cap =
    kind === "sniper" ? 0.42 : kind === "bow" || kind === "crossbow" ? 0.5 : 0.68;
  return Math.min(rawGait, cap);
}

/** Base aim-IK strength by context (before fire-overlay attenuation). */
export function baseAimIkStrength(
  aiming: boolean,
  hipFiring: boolean,
  kind: WeaponKind,
): number {
  if (aiming) {
    if (kind === "bow") return 0.78;
    if (kind === "sniper") return 0.96;
    return 0.9;
  }
  if (hipFiring) return kind === "shotgun" ? 0.48 : 0.58;
  return kind === "bow" ? 0.22 : 0.3;
}