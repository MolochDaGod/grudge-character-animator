import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { WeaponType } from "@workspace/game-content";
import {
  fetchArmor,
  fetchClasses,
  fetchItems,
  fetchMasterWeapons,
  fetchSpellRecipes,
  fetchWeaponSkills,
  fetchWeapons,
  grudgeAssetUrl,
} from "./client";
import type {
  FlatWeaponItem,
  FlatWeaponSkill,
  GrudgeArmorDoc,
  GrudgeArmorItem,
  GrudgeArmorSlotDef,
  GrudgeClassDef,
  GrudgeClassesDoc,
  GrudgeItemsDoc,
  GrudgeMasterWeapon,
  GrudgeMasterWeaponsDoc,
  GrudgeSpellRecipe,
  GrudgeSpellRecipesDoc,
  GrudgeTier,
  GrudgeWeaponItem,
  GrudgeWeaponSkillsDoc,
  GrudgeWeaponType,
  GrudgeWeaponsDoc,
} from "./types";
import { applyOffhandCouplingToGrid, type GearItemRef } from "./offhandCoupling";

const DAY_MS = 24 * 60 * 60 * 1000;

export const grudgeKeys = {
  weaponSkills: ["grudge", "weaponSkills"] as const,
  weapons: ["grudge", "weapons"] as const,
  masterWeapons: ["grudge", "masterWeapons"] as const,
  spellRecipes: ["grudge", "spellRecipes"] as const,
  classes: ["grudge", "classes"] as const,
  items: ["grudge", "items"] as const,
  armor: ["grudge", "armor"] as const,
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
/** Map game-content mesh types → API weapon ids (all 16 feed types). */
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
  other: "SCYTHE",
};

/** Every API weapon id the live feed defines (16 standard + artifact overlap). */
export const API_WEAPON_TYPE_IDS = [
  "SWORD", "AXE", "BOW", "CROSSBOW", "GUN", "DAGGER", "STAFF", "HAMMER",
  "SHIELD", "GREATSWORD", "GREATAXE", "SPEAR", "TOME", "MACE", "WAND", "SCYTHE",
] as const;

/**
 * Find a weapon type by its API id (case-insensitive), e.g. "SWORD" or "sword".
 * Resolves against the same deduped/merged source as {@link allWeaponTypes}, so
 * artifact-only ids (e.g. an artifact-only weapon) are resolvable and an id that
 * exists in both rosters returns the richer artifact entry.
 */
export function findWeaponType(
  doc: GrudgeWeaponSkillsDoc | undefined,
  weaponId: string | null | undefined,
): GrudgeWeaponType | undefined {
  if (!doc || !weaponId) return undefined;
  const up = weaponId.toUpperCase();
  return allWeaponTypes(doc).find((w) => w.id.toUpperCase() === up);
}

/** Live feed skill id → ObjectStore-relative icon path for a weapon type. */
export function feedIconBySkillId(
  doc: GrudgeWeaponSkillsDoc | undefined,
  weaponId: string | null | undefined,
): Map<string, string> {
  const map = new Map<string, string>();
  const wt = findWeaponType(doc, weaponId);
  if (!wt) return map;
  for (const slot of wt.slots) {
    for (const sk of slot.skills) {
      if (sk.icon) map.set(sk.id, sk.icon);
    }
  }
  return map;
}

/** Resolve a weapon type from a game-content WeaponType (lowercase). */
export function weaponTypeForGameType(
  doc: GrudgeWeaponSkillsDoc | undefined,
  type: WeaponType,
): GrudgeWeaponType | undefined {
  return findWeaponType(doc, GAME_TO_API_WEAPON[type]);
}

/**
 * Every weapon type in the catalog, deduped by id — standard roster in the
 * API's declared order, then any artifact-only weapons appended. Artifact
 * weapons (v3+ `artifactWeapons`, e.g. Scythe) are structurally identical
 * (same slots/skills), so their skills + tooltips render everywhere the
 * standard ones do.
 *
 * NOTE: the feed can list the SAME id in both `weaponTypes` and
 * `artifactWeapons` (Scythe appears as both "standard" and "artifact"). When
 * that happens we keep the standard slot position but prefer the artifact entry
 * (it carries the richer `classification` + `levelSystem` metadata), so the
 * weapon is never duplicated in any list/grid.
 *
 * Weapons are NOT gated by class — any class may wield any weapon (free-for-all
 * arsenal). Class only governs class abilities (classes.json); a weapon's own
 * slots drive its skills (shared on the first slots, unique on the higher ones).
 * `classRestrictions` is preserved on the API shape but intentionally not used
 * to filter here.
 */
export function allWeaponTypes(
  doc: GrudgeWeaponSkillsDoc | undefined,
): GrudgeWeaponType[] {
  if (!doc) return [];
  const artifacts = doc.artifactWeapons ?? [];
  if (artifacts.length === 0) return doc.weaponTypes;
  const artifactById = new Map(artifacts.map((w) => [w.id.toUpperCase(), w]));
  // Standard list, with any overlapping id replaced in place by the artifact entry.
  const merged = doc.weaponTypes.map((w) => artifactById.get(w.id.toUpperCase()) ?? w);
  const standardIds = new Set(doc.weaponTypes.map((w) => w.id.toUpperCase()));
  const artifactOnly = artifacts.filter((w) => !standardIds.has(w.id.toUpperCase()));
  return [...merged, ...artifactOnly];
}

/** True if a weapon type is an artifact weapon (v3+ `classification`). */
export function isArtifactWeapon(weaponType: GrudgeWeaponType | undefined): boolean {
  return weaponType?.classification === "artifact";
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

/**
 * Hotbar grid with SHIELD/TOME coupling on slots 2 & 3 for one-handed mainhands.
 */
export function weaponSkillGridCoupled(
  doc: GrudgeWeaponSkillsDoc | undefined,
  weaponType: GrudgeWeaponType | undefined,
  offhandItem: GearItemRef,
  size = 9,
  blocking = false,
): (FlatWeaponSkill | null)[] {
  const grid = weaponSkillGrid(weaponType, size);
  return applyOffhandCouplingToGrid(grid, doc, weaponType?.id, offhandItem, blocking);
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
    cat.items.map((it) => ({
      ...it,
      categoryKey,
      iconBase: cat.iconBase,
      iconMax: cat.iconMax,
    })),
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

// ── master-weapons.json hook + helpers ──────────────────────────────────────

/**
 * Canonical named-weapon roster (master-weapons.json) — the feed the Grudge
 * Studio WEAPON_SKILLS page renders. Cached 24h.
 */
export function useGrudgeMasterWeapons(): UseQueryResult<
  GrudgeMasterWeaponsDoc,
  Error
> {
  return useQuery({
    queryKey: grudgeKeys.masterWeapons,
    queryFn: ({ signal }) => fetchMasterWeapons(signal),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
    retry: 2,
  });
}

/** A weapon category and the (Tier-1 base) weapons it contains. */
export interface MasterWeaponGroup {
  category: string;
  weapons: GrudgeMasterWeapon[];
}

/**
 * Group the Tier-1 base weapons by category, ordered by `categoryOrder`
 * (categories not present in the data are skipped). Matches the reference page,
 * which shows the named base (T1) weapon of each category.
 */
export function masterWeaponsByCategory(
  doc: GrudgeMasterWeaponsDoc | undefined,
  categoryOrder: string[],
): MasterWeaponGroup[] {
  if (!doc) return [];
  const byCat = new Map<string, GrudgeMasterWeapon[]>();
  for (const w of doc.items) {
    if (w.tier !== 1) continue;
    const list = byCat.get(w.category);
    if (list) list.push(w);
    else byCat.set(w.category, [w]);
  }
  return categoryOrder
    .filter((key) => byCat.has(key))
    .map((key) => ({ category: key, weapons: byCat.get(key)! }));
}

/** One named-weapon "line": a base weapon and all of its tier variants. */
export interface MasterWeaponLine {
  baseUuid: string;
  baseName: string;
  category: string;
  /** Icon for the line (shared across tiers); resolve with grudgeAssetUrl(). */
  iconUrl: string;
  /** Tier variants, ascending by tier (1..8). */
  tiers: GrudgeMasterWeapon[];
}

/** A weapon category and the named-weapon lines it contains. */
export interface MasterWeaponLineGroup {
  category: string;
  lines: MasterWeaponLine[];
}

/**
 * Group the FULL named-weapon roster by category → base-weapon line → tiers.
 * Unlike `masterWeaponsByCategory` (which only surfaces the Tier-1 base for the
 * spellbook list), this preserves every tier so the panel can render a per-weapon
 * tiered tree. Categories are ordered by `categoryOrder`; lines sort by name and
 * tiers sort ascending.
 */
export function masterWeaponLinesByCategory(
  doc: GrudgeMasterWeaponsDoc | undefined,
  categoryOrder: string[],
): MasterWeaponLineGroup[] {
  if (!doc) return [];
  const byCat = new Map<string, Map<string, GrudgeMasterWeapon[]>>();
  for (const w of doc.items) {
    let lines = byCat.get(w.category);
    if (!lines) {
      lines = new Map();
      byCat.set(w.category, lines);
    }
    const key = w.baseUuid || w.baseName;
    const list = lines.get(key);
    if (list) list.push(w);
    else lines.set(key, [w]);
  }
  return categoryOrder
    .filter((key) => byCat.has(key))
    .map((key) => {
      const lineMap = byCat.get(key)!;
      const lines: MasterWeaponLine[] = [];
      for (const tiers of lineMap.values()) {
        tiers.sort((a, b) => a.tier - b.tier);
        const base = tiers[0];
        lines.push({
          baseUuid: base.baseUuid || base.baseName,
          baseName: base.baseName,
          category: base.category,
          iconUrl: base.iconUrl,
          tiers,
        });
      }
      lines.sort((a, b) => a.baseName.localeCompare(b.baseName));
      return { category: key, lines };
    });
}

/** A weapon skill node parsed from an authored "Name (effect)" string. */
export interface ParsedWeaponSkill {
  name: string;
  effect: string;
  kind: "signature" | "ability" | "passive";
}

/** Parse one "Name (effect)" string into a name + effect pair. */
function parseSkillString(
  raw: string,
  kind: ParsedWeaponSkill["kind"],
): ParsedWeaponSkill {
  const open = raw.indexOf("(");
  if (open < 0) return { name: raw.trim(), effect: "", kind };
  const name = raw.slice(0, open).trim();
  const close = raw.lastIndexOf(")");
  const effect = raw.slice(open + 1, close > open ? close : undefined).trim();
  return { name, effect, kind };
}

/**
 * Flatten a weapon's authored skill loadout (signature → abilities → passives)
 * into a single ordered list of parsed skill nodes.
 */
export function parseWeaponSkills(
  weapon: GrudgeMasterWeapon | undefined,
): ParsedWeaponSkill[] {
  if (!weapon) return [];
  const out: ParsedWeaponSkill[] = [];
  if (weapon.signature)
    out.push(parseSkillString(weapon.signature, "signature"));
  for (const a of weapon.abilities ?? [])
    out.push(parseSkillString(a, "ability"));
  for (const p of weapon.passives ?? [])
    out.push(parseSkillString(p, "passive"));
  return out;
}

// ── master-spellRecipes.json hook + helpers ─────────────────────────────────

/**
 * Arcane Staff spell-recipe catalog (master-spellRecipes.json) — the Spellcraft
 * system grouped by magic school. Cached 24h.
 */
export function useGrudgeSpellRecipes(): UseQueryResult<
  GrudgeSpellRecipesDoc,
  Error
> {
  return useQuery({
    queryKey: grudgeKeys.spellRecipes,
    queryFn: ({ signal }) => fetchSpellRecipes(signal),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
    retry: 2,
  });
}

/**
 * Spell recipes filtered to one school (or all when `school` is null/undefined),
 * preserving the feed's order.
 */
export function spellsBySchool(
  doc: GrudgeSpellRecipesDoc | undefined,
  school?: string | null,
): GrudgeSpellRecipe[] {
  const recipes = doc?.recipes ?? [];
  return school ? recipes.filter((r) => r.school === school) : recipes;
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

// ── master-items.json hook + helpers (item-browser art) ──────────────────────

/**
 * Canonical combined item database (master-items.json) — the feed the Grudge
 * Studio item browser renders. Used to resolve real per-item icon art by name
 * across the foundry/crafting UI. Cached 24h.
 */
export function useGrudgeItems(): UseQueryResult<GrudgeItemsDoc, Error> {
  return useQuery({
    queryKey: grudgeKeys.items,
    queryFn: ({ signal }) => fetchItems(signal),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
    retry: 2,
  });
}

const _ICON_MAP_CACHE = new WeakMap<GrudgeItemsDoc, Map<string, string>>();

/** Lazily build (and cache, per-doc) a name → absolute icon URL lookup. */
function itemIconMap(doc: GrudgeItemsDoc): Map<string, string> {
  let map = _ICON_MAP_CACHE.get(doc);
  if (map) return map;
  map = new Map();
  for (const it of doc.items) {
    if (!it.iconUrl) continue;
    const url = grudgeAssetUrl(it.iconUrl);
    for (const raw of [it.name, it.baseName]) {
      if (!raw) continue;
      const key = raw.toLowerCase().trim();
      if (!map.has(key)) map.set(key, url);
    }
  }
  _ICON_MAP_CACHE.set(doc, map);
  return map;
}

/**
 * Resolve the real item-browser icon URL for an item by display name, or
 * undefined when the item isn't in the database (callers fall back to a glyph).
 * Matching is case-insensitive against both `name` and `baseName`.
 */
export function itemIconUrl(
  doc: GrudgeItemsDoc | undefined,
  name: string | null | undefined,
): string | undefined {
  if (!doc || !name) return undefined;
  return itemIconMap(doc).get(name.toLowerCase().trim());
}

// ── armor.json hook + helpers (the shoulder slot + all armour) ───────────────

/**
 * Live armour catalog (armor.json) — 168 pieces across 4 materials and 9 slots,
 * the source of the shoulder (Shoulder Guard) slot. Cached 24h.
 */
export function useGrudgeArmor(): UseQueryResult<GrudgeArmorDoc, Error> {
  return useQuery({
    queryKey: grudgeKeys.armor,
    queryFn: ({ signal }) => fetchArmor(signal),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
    retry: 2,
  });
}

/** Every armour piece flattened across all materials, in feed order. */
export function armorItems(doc: GrudgeArmorDoc | undefined): GrudgeArmorItem[] {
  if (!doc) return [];
  return Object.values(doc.materials).flatMap((m) => m.items ?? []);
}

/**
 * Armour pieces of one slot type (e.g. "Shoulder"), in feed order. Pass null to
 * get every piece. Matching is case-insensitive.
 */
export function armorBySlot(
  doc: GrudgeArmorDoc | undefined,
  type: string | null | undefined,
): GrudgeArmorItem[] {
  const all = armorItems(doc);
  if (!type) return all;
  const t = type.toLowerCase();
  return all.filter((it) => it.type.toLowerCase() === t);
}

/**
 * The slot icon family for an armour slot key (e.g. "shoulder"), or undefined
 * when the feed has no such slot. Feed into {@link armorIconCandidates}.
 */
export function armorSlot(
  doc: GrudgeArmorDoc | undefined,
  slotKey: string | null | undefined,
): GrudgeArmorSlotDef | undefined {
  if (!doc || !slotKey) return undefined;
  return doc.slots[slotKey.toLowerCase()];
}
