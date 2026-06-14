import type {
  GrudgeArmorDoc,
  GrudgeClassesDoc,
  GrudgeItemsDoc,
  GrudgeMasterWeaponsDoc,
  GrudgeSpellRecipesDoc,
  GrudgeWeaponSkillsDoc,
  GrudgeWeaponsDoc,
} from "./types";

/** Root of the Grudge Studio ObjectStore (GitHub Pages, no auth). */
export const GRUDGE_API_BASE = "https://molochdagod.github.io/ObjectStore";

/**
 * Resolve an ObjectStore-relative asset path (e.g. a skill/weapon icon) to an
 * absolute URL. Icon paths in the API look like "/icons/pack/weapons/Sword_01.png".
 */
export function grudgeAssetUrl(path: string | null | undefined): string {
  if (!path) return "";
  return `${GRUDGE_API_BASE}/${String(path).replace(/^\//, "")}`;
}

/** Stable 32-bit hash of a string (for deterministic icon picks). */
function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Ordered list of candidate icon URLs for a weapon, best → fallback. The
 * weapons feed only gives a per-category icon family (`iconBase`) + a claimed
 * range (`iconMax`); there is no canonical per-item icon, so we deterministically
 * pick a stable index from the item id. Icon file naming is inconsistent across
 * families (some zero-padded `Sword_01`, some not `staff_1`), so we offer both
 * paddings. Consumers should render the first that loads and fall back to a
 * vector glyph if every candidate 404s (some claimed indices/tools have no art).
 */
export function weaponIconCandidates(item: {
  id: string;
  iconBase?: string;
  iconMax?: number;
  spritePath?: string;
}): string[] {
  const urls: string[] = [];
  if (item.spritePath) urls.push(grudgeAssetUrl(item.spritePath));
  const base = item.iconBase;
  const max = item.iconMax ?? 0;
  if (base && max > 0) {
    const n = (hashStr(item.id) % max) + 1;
    const padded = String(n).padStart(2, "0");
    urls.push(grudgeAssetUrl(`icons/weapons/${base}_${padded}.png`));
    if (padded !== String(n)) {
      urls.push(grudgeAssetUrl(`icons/weapons/${base}_${n}.png`));
    }
  }
  return urls;
}

/**
 * Ordered candidate icon URLs for an armour slot, best → fallback. Like
 * {@link weaponIconCandidates}, the armor feed only gives a per-slot icon family
 * (`iconBase` + `iconFolder` + `maxIcons`); the per-item `spritePath`s in
 * armor.json point at subfolders that currently 404, so we resolve against the
 * flat slot icon family and pick a stable index from a seed string (an item id
 * or name). File naming is mostly zero-padded (`Shoulder_01`) but inconsistent,
 * so we offer both paddings; render the first that loads, else a vector glyph.
 * NOTE: `iconBase` already carries its trailing separator (e.g. "Shoulder_").
 */
export function armorIconCandidates(
  slot: { iconBase: string; iconFolder: string; maxIcons: number },
  seed: string,
): string[] {
  const urls: string[] = [];
  const max = slot.maxIcons ?? 0;
  if (slot.iconBase && slot.iconFolder && max > 0) {
    const n = (hashStr(seed) % max) + 1;
    const padded = String(n).padStart(2, "0");
    urls.push(grudgeAssetUrl(`icons/${slot.iconFolder}/${slot.iconBase}${padded}.png`));
    if (padded !== String(n)) {
      urls.push(grudgeAssetUrl(`icons/${slot.iconFolder}/${slot.iconBase}${n}.png`));
    }
  }
  return urls;
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${GRUDGE_API_BASE}${path}`, { signal });
  if (!res.ok) {
    throw new Error(
      `Grudge API request "${path}" failed: ${res.status} ${res.statusText}`,
    );
  }
  return (await res.json()) as T;
}

/** Fetch the live weapon-skills catalog (17 weapon types, 200+ skills). */
export async function fetchWeaponSkills(
  signal?: AbortSignal,
): Promise<GrudgeWeaponSkillsDoc> {
  const doc = await fetchJson<GrudgeWeaponSkillsDoc>(
    "/api/v1/weaponSkills.json",
    signal,
  );
  if (!doc || !Array.isArray(doc.weaponTypes)) {
    throw new Error("Grudge API: unexpected weaponSkills.json shape");
  }
  return doc;
}

/** Fetch the live weapon catalog (139 weapons across 25 categories, 8 tiers). */
export async function fetchWeapons(
  signal?: AbortSignal,
): Promise<GrudgeWeaponsDoc> {
  const doc = await fetchJson<GrudgeWeaponsDoc>("/api/v1/weapons.json", signal);
  if (!doc || typeof doc.categories !== "object") {
    throw new Error("Grudge API: unexpected weapons.json shape");
  }
  return doc;
}

/**
 * Fetch the canonical named-weapon roster (master-weapons.json) — the same feed
 * the Grudge Studio WEAPON_SKILLS page renders. Hundreds of named weapons across
 * ~18 categories and 8 tiers, each with its own icon + skill loadout.
 */
export async function fetchMasterWeapons(
  signal?: AbortSignal,
): Promise<GrudgeMasterWeaponsDoc> {
  const doc = await fetchJson<GrudgeMasterWeaponsDoc>(
    "/api/v1/master-weapons.json",
    signal,
  );
  if (!doc || !Array.isArray(doc.items)) {
    throw new Error("Grudge API: unexpected master-weapons.json shape");
  }
  return doc;
}

/**
 * Fetch the Arcane Staff spell-recipe catalog (master-spellRecipes.json) — the
 * Spellcraft system: spells grouped across 6 magic schools.
 */
export async function fetchSpellRecipes(
  signal?: AbortSignal,
): Promise<GrudgeSpellRecipesDoc> {
  const doc = await fetchJson<GrudgeSpellRecipesDoc>(
    "/api/v1/master-spellRecipes.json",
    signal,
  );
  if (!doc || !Array.isArray(doc.recipes)) {
    throw new Error("Grudge API: unexpected master-spellRecipes.json shape");
  }
  return doc;
}

/** Fetch the live class catalog (4 classes + the rank-tier ladder). */
export async function fetchClasses(
  signal?: AbortSignal,
): Promise<GrudgeClassesDoc> {
  const doc = await fetchJson<GrudgeClassesDoc>("/api/v1/classes.json", signal);
  if (!doc || typeof doc.classes !== "object") {
    throw new Error("Grudge API: unexpected classes.json shape");
  }
  return doc;
}

/**
 * Fetch the canonical combined item database (master-items.json) — the feed the
 * Grudge Studio item browser renders. Every item has a real per-item `iconUrl`,
 * so this is the source of truth for item art across the foundry/crafting UI.
 */
export async function fetchItems(signal?: AbortSignal): Promise<GrudgeItemsDoc> {
  const doc = await fetchJson<GrudgeItemsDoc>("/api/v1/master-items.json", signal);
  if (!doc || !Array.isArray(doc.items)) {
    throw new Error("Grudge API: unexpected master-items.json shape");
  }
  return doc;
}

/**
 * Fetch the live armour catalog (armor.json) — 168 pieces across 4 materials and
 * 9 slots (helm, shoulder, chest, hands, feet, legs, ring, necklace, relic).
 * This feed is the source of the *shoulder* (Shoulder Guard) slot; resolve slot
 * icons with {@link armorIconCandidates}.
 */
export async function fetchArmor(signal?: AbortSignal): Promise<GrudgeArmorDoc> {
  const doc = await fetchJson<GrudgeArmorDoc>("/api/v1/armor.json", signal);
  if (!doc || typeof doc.materials !== "object" || typeof doc.slots !== "object") {
    throw new Error("Grudge API: unexpected armor.json shape");
  }
  return doc;
}
