import type { ClassId, FactionId, PrefabRaceId } from "@workspace/game-content";

/* ============================================================================
 * Shared emblem/icon resolver — the single source of truth for mapping a
 * race / faction / class id to its hand-authored ornate circular emblem.
 *
 * Emblems live in public/assets (served under the artifact base path, which is
 * /game/ — never root). Always resolve through import.meta.env.BASE_URL so the
 * paths stay correct in dev and in production.
 * ========================================================================== */

const EMBLEM_BASE = `${import.meta.env.BASE_URL}assets/emblems`;
const CLASS_EMBLEM_BASE = `${import.meta.env.BASE_URL}assets/class-emblems`;

/** Race id → ornate race emblem (six playable races). */
export function raceEmblem(race: PrefabRaceId): string {
  return `${EMBLEM_BASE}/${race}.webp`;
}

/** Faction id → ornate faction emblem (Crusade / Fabled / Legion). */
export function factionEmblem(faction: FactionId): string {
  return `${EMBLEM_BASE}/${faction}.webp`;
}

/** Class id → ornate class emblem (Mage / Warrior / Ranger / Worge). */
export function classEmblem(cls: ClassId): string {
  return `${CLASS_EMBLEM_BASE}/${cls}.webp`;
}
