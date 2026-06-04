import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { WeaponType } from "@workspace/game-content";
import { fetchClasses, fetchWeaponSkills, fetchWeapons } from "./client";
import type {
  FlatWeaponItem,
  FlatWeaponSkill,
  GrudgeClassDef,
  GrudgeClassId,
  GrudgeClassesDoc,
  GrudgeTier,
  GrudgeWeaponItem,
  GrudgeWeaponSkillsDoc,
  GrudgeWeaponType,
  GrudgeWeaponsDoc,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

export const grudgeKeys = {
  weaponSkills: ["grudge", "weaponSkills"] as const,
  weapons: ["grudge", "weapons"] as const,
  classes: ["grudge", "classes"] as const,
};

/**
 * Live weapon-skill catalog from the Grudge ObjectStore.
 * Cached 24h (per the API's caching guidance) and auto-refetches for updates.
 */
export function useGrudgeWeaponSkills(): UseQueryResult<
  GrudgeWeaponSkillsDoc,
  Error
> {
  return useQuery({
    queryKey: grudgeKeys.weaponSkills,
    queryFn: ({ signal }) => fetchWeaponSkills(signal),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
    retry: 2,
  });
}

// ── Pure derivation helpers (safe to call outside React) ──────────────────────

/**
 * Map the game-content WeaponType (lowercase) to the API's UPPERCASE weapon id.
 * Types with no API equivalent (pick/other) are intentionally omitted.
 */
export const GAME_TO_API_WEAPON: Partial<Record<WeaponType, string>> = {
  sword: "SWORD",
  axe: "AXE",
  hammer: "HAMMER",
  mace: "MACE",
  staff: "STAFF",
  bow: "BOW",
  spear: "SPEAR",
  dagger: "DAGGER",
  shield: "SHIELD",
};

/** Find a weapon type by its API id (case-insensitive), e.g. "SWORD" or "sword". */
export function findWeaponType(
  doc: GrudgeWeaponSkillsDoc | undefined,
  weaponId: string | null | undefined,
): GrudgeWeaponType | undefined {
  if (!doc || !weaponId) return undefined;
  const up = weaponId.toUpperCase();
  return doc.weaponTypes.find((w) => w.id.toUpperCase() === up);
}

/** Resolve a weapon type from a game-content WeaponType (lowercase). */
export function weaponTypeForGameType(
  doc: GrudgeWeaponSkillsDoc | undefined,
  type: WeaponType,
): GrudgeWeaponType | undefined {
  return findWeaponType(doc, GAME_TO_API_WEAPON[type]);
}

/** All weapon types a class may wield, in the API's declared order. */
export function weaponTypesForClass(
  doc: GrudgeWeaponSkillsDoc | undefined,
  classId: GrudgeClassId,
): GrudgeWeaponType[] {
  if (!doc) return [];
  const allowed = new Set(
    (doc.classRestrictions[classId] ?? []).map((id) => id.toUpperCase()),
  );
  return doc.weaponTypes.filter((w) => allowed.has(w.id.toUpperCase()));
}

/**
 * Flatten an equipped weapon's slots into a single ordered skill list
 * (primary → secondary → ability → ultimate), preserving slot context.
 * This is what populates the per-character Skills grid / hotbar.
 */
export function flattenWeaponSkills(
  weaponType: GrudgeWeaponType | undefined,
): FlatWeaponSkill[] {
  if (!weaponType) return [];
  return weaponType.slots.flatMap((slot) =>
    slot.skills.map((skill) => ({
      ...skill,
      slotType: slot.type,
      slotLabel: slot.label,
      unlockTier: slot.unlockTier,
    })),
  );
}

/**
 * Build a fixed-length grid (default 9 slots) of an equipped weapon's skills,
 * padding the tail with nulls for empty slots. Matches the HUD's 9-slot grid.
 */
export function weaponSkillGrid(
  weaponType: GrudgeWeaponType | undefined,
  size = 9,
): (FlatWeaponSkill | null)[] {
  const flat = flattenWeaponSkills(weaponType);
  const grid: (FlatWeaponSkill | null)[] = [];
  for (let i = 0; i < size; i++) grid.push(flat[i] ?? null);
  return grid;
}

// ── weapons.json hook + helpers ──────────────────────────────────────────────

/** Live weapon catalog (139 weapons / 25 categories / 8 tiers). Cached 24h. */
export function useGrudgeWeapons(): UseQueryResult<GrudgeWeaponsDoc, Error> {
  return useQuery({
    queryKey: grudgeKeys.weapons,
    queryFn: ({ signal }) => fetchWeapons(signal),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
    retry: 2,
  });
}

/** Flatten every weapon out of its category, preserving the category key. */
export function flattenWeapons(
  doc: GrudgeWeaponsDoc | undefined,
): FlatWeaponItem[] {
  if (!doc) return [];
  return Object.entries(doc.categories).flatMap(([categoryKey, cat]) =>
    cat.items.map((it) => ({ ...it, categoryKey })),
  );
}

export interface WeaponStatLine {
  /** Bare stat name, e.g. "damage", "speed", "crit". */
  key: string;
  label: string;
  value: number;
}

const STAT_LABELS: Record<string, string> = {
  damage: "Damage",
  speed: "Attack Speed",
  combo: "Combo",
  crit: "Crit %",
  block: "Block %",
  defense: "Defense",
  hp: "Health",
  mana: "Mana",
};

const STAT_ORDER = [
  "damage",
  "speed",
  "combo",
  "crit",
  "block",
  "defense",
  "hp",
  "mana",
];

/**
 * Resolve a weapon's stats at a given tier (1-based). Each stat is
 * `<stat>Base + <stat>PerTier * (tier - 1)`, derived generically so shields
 * (hp/mana) and damage weapons both work.
 */
export function computeWeaponStats(
  item: GrudgeWeaponItem | undefined,
  tier = 1,
): WeaponStatLine[] {
  const s = item?.stats;
  if (!s) return [];
  const t = Math.max(1, tier);
  const lines: WeaponStatLine[] = [];
  for (const baseKey of Object.keys(s)) {
    if (!baseKey.endsWith("Base")) continue;
    const stat = baseKey.slice(0, -4);
    const per = s[`${stat}PerTier`] ?? 0;
    const raw = (s[baseKey] ?? 0) + per * (t - 1);
    lines.push({
      key: stat,
      label: STAT_LABELS[stat] ?? stat.charAt(0).toUpperCase() + stat.slice(1),
      value: Math.round(raw * 10) / 10,
    });
  }
  lines.sort((a, b) => {
    const ai = STAT_ORDER.indexOf(a.key);
    const bi = STAT_ORDER.indexOf(b.key);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
  return lines;
}

// ── classes.json hook + helpers ──────────────────────────────────────────────

/** Live class catalog (4 classes + rank-tier ladder). Cached 24h. */
export function useGrudgeClasses(): UseQueryResult<GrudgeClassesDoc, Error> {
  return useQuery({
    queryKey: grudgeKeys.classes,
    queryFn: ({ signal }) => fetchClasses(signal),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
    retry: 2,
  });
}

/** Canonical class order for the four playable classes. */
export const GRUDGE_CLASS_ORDER = [
  "warrior",
  "mage",
  "ranger",
  "worge",
] as const;

/** Map a lowercase class id (classes.json) → the capitalized id used by weaponSkills.json. */
export const CLASS_ID_TO_API: Record<string, GrudgeClassId> = {
  warrior: "Warrior",
  mage: "Mage",
  ranger: "Ranger",
  worge: "Worge",
};

/** Classes in canonical order. */
export function classList(doc: GrudgeClassesDoc | undefined): GrudgeClassDef[] {
  if (!doc) return [];
  return GRUDGE_CLASS_ORDER.map((id) => doc.classes[id]).filter(
    (c): c is GrudgeClassDef => Boolean(c),
  );
}

/** Find the tier band a given rank/level falls into. */
export function tierForRank(
  doc: GrudgeClassesDoc | undefined,
  rank: number,
): GrudgeTier | undefined {
  if (!doc) return undefined;
  return doc.tiers.find((t) => rank >= t.minRank && rank <= t.maxRank);
}
