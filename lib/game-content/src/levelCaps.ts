// ── Level caps (production SSOT) ──────────────────────────────────────────────
//
// Player heroes (characters) progress to Lv.20 — class skill tiers unlock at
// 0/1/5/10/15/20. Field units (allies, enemies, guild roster troops) can reach
// Lv.100 for mastery and power scaling.

/** Max level for a player hero / character sheet. */
export const CHARACTER_MAX_LEVEL = 20;

/** Max level for a field unit (ally, enemy, guild troop). */
export const UNIT_MAX_LEVEL = 100;

export type EntityLevelKind = "character" | "unit";

export function levelCapForKind(kind: EntityLevelKind): number {
  return kind === "unit" ? UNIT_MAX_LEVEL : CHARACTER_MAX_LEVEL;
}

export function clampLevel(level: number, kind: EntityLevelKind = "character"): number {
  const n = Math.floor(Number(level) || 0);
  return Math.max(1, Math.min(levelCapForKind(kind), n));
}

export function clampCharacterLevel(level: number): number {
  return clampLevel(level, "character");
}

export function clampUnitLevel(level: number): number {
  return clampLevel(level, "unit");
}