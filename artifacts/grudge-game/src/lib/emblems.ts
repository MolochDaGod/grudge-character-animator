import {
  CLASS_FAMILY,
  PRODUCT_CLASS_IDS,
  type ClassId,
  type FactionId,
  type PrefabCharacter,
  type PrefabRaceId,
} from "@workspace/game-content";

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

/** Class id → ornate class emblem (family art: mage/warrior/ranger/worge). */
export function classEmblem(cls: ClassId): string {
  const family = CLASS_FAMILY[cls] ?? "warrior";
  return `${CLASS_EMBLEM_BASE}/${family}.webp`;
}

/* ----------------------------------------------------------------------------
 * Loose resolvers — accept arbitrary display strings (e.g. "Warrior", "Elf",
 * "Crusade") and return an emblem URL only when the value maps to a known id.
 * Returns null for non-canonical entities (e.g. a "Slime" enemy) so callers can
 * gracefully fall back to an emoji.
 * -------------------------------------------------------------------------- */

const RACE_IDS = new Set<PrefabRaceId>(["human", "barbarian", "dwarf", "elf", "orc", "undead"]);
const CLASS_IDS = new Set<ClassId>(PRODUCT_CLASS_IDS);
const FACTION_IDS = new Set<FactionId>(["crusade", "fabled", "legion"]);

export function raceEmblemFor(value: string | null | undefined): string | null {
  const k = (value ?? "").toLowerCase();
  return RACE_IDS.has(k as PrefabRaceId) ? raceEmblem(k as PrefabRaceId) : null;
}

export function classEmblemFor(value: string | null | undefined): string | null {
  const k = (value ?? "").toLowerCase();
  return CLASS_IDS.has(k as ClassId) ? classEmblem(k as ClassId) : null;
}

export function factionEmblemFor(value: string | null | undefined): string | null {
  const k = (value ?? "").toLowerCase();
  return FACTION_IDS.has(k as FactionId) ? factionEmblem(k as FactionId) : null;
}

/** Best single emblem for an entity chip: class → race → faction, else null. */
export function entityEmblem(opts: { cls?: string; race?: string; faction?: string }): string | null {
  return classEmblemFor(opts.cls) ?? raceEmblemFor(opts.race) ?? factionEmblemFor(opts.faction);
}

/** Prefab roster portrait — race emblem with class fallback. */
export function prefabEmblem(p: PrefabCharacter): string {
  return raceEmblem(p.raceId);
}
