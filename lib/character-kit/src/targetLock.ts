/**
 * Tab-target lock zones — size and magnet strength from weapon type + tier.
 * Zone area = fraction × viewport area (w = vw·√f, h = vh·√f). Higher accuracy
 * → smaller zone. Soft lock (hip) is wide; hard lock (RMB) is tight + stronger magnet.
 */
import type { WeaponDef, WeaponKind } from "./weapons";

export type WeaponTier = 1 | 2 | 3 | 4 | 5;

export interface TargetLockProfile {
  /** Combined 0..1 accuracy (tier + spread). */
  accuracy: number;
  /** Soft-lock zone area as a fraction of viewport area (0..1). */
  softAreaFrac: number;
  /** Hard-lock zone area fraction — always smaller than soft. */
  hardAreaFrac: number;
  /** Screen-space magnet radius (px) toward the locked target. */
  magnetRadiusPx: number;
  /** Hard-lock magnet multiplier (demo Shift ≈ 1.65). */
  hardMagnetBoost: number;
  /** Camera yaw/pitch chase toward target per second (hard lock only). */
  cameraAssistRate: number;
}

const DEFAULT_TIER_BY_KIND: Partial<Record<WeaponKind, WeaponTier>> = {
  shotgun: 1,
  pistol: 2,
  rifle: 3,
  sniper: 5,
  bow: 3,
  rpg: 2,
  crossbow: 3,
};

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function spreadAccuracy(spreadDeg: number | undefined): number {
  const s = spreadDeg ?? 1;
  return clamp01(1 - s / 6.5);
}

function tierAccuracy(tier: WeaponTier): number {
  return (tier - 1) / 4;
}

export function resolveWeaponTier(def: WeaponDef): WeaponTier {
  if (def.tier != null) return def.tier;
  return DEFAULT_TIER_BY_KIND[def.kind] ?? 3;
}

export function targetLockProfileFor(def: WeaponDef): TargetLockProfile {
  const tier = resolveWeaponTier(def);
  const accuracy = clamp01(spreadAccuracy(def.spreadDeg) * 0.6 + tierAccuracy(tier) * 0.4);

  return {
    accuracy,
    softAreaFrac: lerp(0.36, 0.12, accuracy),
    hardAreaFrac: lerp(0.15, 0.042, accuracy),
    magnetRadiusPx: lerp(155, 95, accuracy),
    hardMagnetBoost: 1.65,
    cameraAssistRate: lerp(4.5, 9, accuracy),
  };
}

/** Viewport-proportional zone from an area fraction (demo: side = dim × √area). */
export function zoneDimsFromArea(
  viewportW: number,
  viewportH: number,
  areaFrac: number,
): { w: number; h: number } {
  const s = Math.sqrt(Math.max(0, areaFrac));
  return { w: viewportW * s, h: viewportH * s };
}