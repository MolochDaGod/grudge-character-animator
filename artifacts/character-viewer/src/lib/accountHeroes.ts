/**
 * The heroes of the signed-in account, as the scenes and panels show them.
 * Every hero comes from the account server and keeps its own ids:
 *   id     the character UUID, the only key games pass around
 *   code   the readable GRDG-… stamp, for showing to people
 *   gear   worn items. uuid is the item's own Grudge UUID, null for a plain copy
 * Nothing here makes up an id, a level or a name.
 */
import type { EngineCharacter } from "./engineAccount";
import type { GameEra } from "./gameEras";
import { GAME_ERAS, ERA_SLOT_COUNT } from "./gameEras";

export interface HeroGear {
  slot: string;
  name: string;
  itemId: string;
  uuid: string | null;
  tier: number | null;
}

/** One hero in GET /api/passport (docs/GAME_PASSPORT.md in Grudge-Builder). */
export interface PassportHero {
  id: string;
  code?: string | null;
  equipment?: { slot: string; itemId: string; uuid: string | null; name?: string | null; tier?: number | null }[];
}

export interface Passport {
  account?: { grudgeId: string | null; name: string; avatar: string | null };
  spawn?: { userId: string; username: string } | null;
  characters?: PassportHero[];
}

const words = (s: string) => s.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim();

const eraOf = (c: EngineCharacter): GameEra =>
  GAME_ERAS.includes(c.gameEra as GameEra) ? (c.gameEra as GameEra) : "warlords";

/** The readable code. Older rows only have it inside model3d. */
export function heroCode(c: EngineCharacter): string | null {
  const m = (c.model3d || {}) as { grudgeCode?: unknown; grudgeDisplayId?: unknown };
  const code = [c.grudgeCode, m.grudgeCode, m.grudgeDisplayId].find((v) => typeof v === "string" && v.trim());
  return code ? String(code) : null;
}

/** Which game made the hero, when its record says so. */
export function heroMadeIn(c: EngineCharacter): string | null {
  const from = String((c.model3d as { sourceUrl?: unknown } | null | undefined)?.sourceUrl || "");
  if (/grudge-lords/i.test(from)) return "Grudge Lords";
  return eraOf(c) === "warlords" ? "Grudge Warlords" : null;
}

/** Adds the code and the worn items with their UUIDs. Without a passport the worn items still show, without UUIDs. */
export function withPassport(rows: EngineCharacter[], passport: Passport | null): EngineCharacter[] {
  const byId = new Map((passport?.characters || []).map((h) => [h.id, h]));
  return rows.map((c) => {
    const gear: HeroGear[] = byId.get(c.id)?.equipment?.map((g) => ({
      slot: words(g.slot), name: g.name || words(g.itemId), itemId: g.itemId, uuid: g.uuid || null, tier: g.tier ?? null,
    })) ?? Object.entries(c.equipment || {}).flatMap(([slot, itemId]) =>
      typeof itemId === "string" && itemId ? [{ slot: words(slot), name: words(itemId), itemId, uuid: null, tier: null }] : [],
    );
    return { ...c, grudgeCode: byId.get(c.id)?.code || heroCode(c) || undefined, gear };
  });
}

/** Every hero under its era, oldest first, so a hero keeps its place. */
export function groupByEra(rows: EngineCharacter[]): Record<GameEra, EngineCharacter[]> {
  const out = Object.fromEntries(GAME_ERAS.map((e) => [e, [] as EngineCharacter[]])) as Record<GameEra, EngineCharacter[]>;
  const at = (c: EngineCharacter) => Number(c.createdAt) || Date.parse(String(c.createdAt || "")) || 0;
  for (const c of [...rows].sort((a, b) => at(a) - at(b) || a.id.localeCompare(b.id))) out[eraOf(c)].push(c);
  return out;
}

/** The four heroes on the scene. The active hero is always one of them, also on older accounts that have more than four. */
export function pickCrew(list: EngineCharacter[], activeId: string | null): EngineCharacter[] {
  const crew = list.slice(0, ERA_SLOT_COUNT);
  const active = activeId && !crew.some((c) => c.id === activeId) ? list.find((c) => c.id === activeId) : null;
  return active ? [...crew.slice(0, ERA_SLOT_COUNT - 1), active] : crew;
}

type Look = { equippedMeshes?: Record<string, unknown>; weaponSlots?: Record<string, unknown>; armorColor?: string; prefabId?: string | null; startingPrefabId?: string | null };
const letters = (m?: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(m || {}).filter((e): e is [string, string] => typeof e[1] === "string" && !!e[1]));

/** What the 3D scene needs to dress the hero the way it was saved. */
export function heroLook(c: EngineCharacter) {
  const m = (c.model3d || {}) as Look, equippedMeshes = letters(m.equippedMeshes), weaponSlots = letters(m.weaponSlots);
  return {
    prefabId: m.prefabId || m.startingPrefabId || null,
    saved: Object.keys(equippedMeshes).length || Object.keys(weaponSlots).length ? { equippedMeshes, weaponSlots } : null,
  };
}

export const heroLine = (c: EngineCharacter) =>
  [words(c.raceId || ""), words(c.classId || "")].filter(Boolean).join(" ").replace(/\b[a-z]/g, (l) => l.toUpperCase());
