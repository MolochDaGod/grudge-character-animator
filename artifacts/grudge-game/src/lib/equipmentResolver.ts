/* ============================================================================
 * Equipment resolver — bridges the Main Panel's per-entity loadout to the real
 * Grudge Studio API and the deterministic GRUDGE identity scheme.
 *
 *  • Weapon slots (mainhand/offhand) are matched against the live
 *    `master-weapons.json` roster, so they carry their REAL Grudge Studio uuid,
 *    tier / tierLabel / tierColor and per-item iconUrl.
 *  • Slots with no Studio feed (armour, jewelry, relics) keep their curated art
 *    but are minted a DETERMINISTIC item fingerprint (stable across reloads).
 *  • The whole loadout rolls up into a single deterministic `equipmentHash`
 *    (EQP-…) and the character gets a deterministic GRUDGE id (GRDG-…).
 *
 * All identity math is pure (game-content has no DOM/Node globals).
 * ========================================================================== */

import {
  grudgeId,
  equipmentHash,
  itemFingerprint,
  type SpecItem,
} from "@workspace/game-content";
import type {
  GrudgeMasterWeapon,
  GrudgeMasterWeaponsDoc,
} from "@/lib/grudge-api";
import type { EquipItem } from "@/pages/PanelData";

export interface ResolvedEquipItem {
  name: string;
  rarity: string;
  /** ObjectStore-relative icon path (no leading slash) for IconImg/ICON(). */
  iconPath: string;
  /** Deterministic GRUDGE item id — the real Studio uuid when API-matched. */
  uuid: string;
  /** Studio tier (null for derived items with no Studio record). */
  tier: number | null;
  tierLabel: string | null;
  /** Accent/border color — Studio tierColor when matched, else "". */
  accent: string;
  /** Where the item's identity came from. */
  source: "grudge-studio" | "derived";
  /** Per-slot deterministic spec used to roll up the loadout hash. */
  spec: SpecItem;
  /** The full Studio record when matched (stats, abilities, signature…). */
  apiWeapon?: GrudgeMasterWeapon;
}

export interface ResolvedLoadout {
  items: Record<string, ResolvedEquipItem | null>;
  /** Deterministic loadout fingerprint over all equipped specs (EQP-…). */
  hash: string | null;
  /** Character's deterministic GRUDGE id (GRDG-…). */
  characterId: string;
  equippedCount: number;
  /** How many equipped items resolved to a real Grudge Studio record. */
  studioCount: number;
}

/** Slots that hold a weapon/shield and so can match the Studio weapon roster. */
const WEAPON_SLOTS = new Set(["mainhand", "offhand"]);

/** rarity → a coarse tier so derived items still roll into the loadout hash. */
const RARITY_TIER: Record<string, number> = {
  common: 0,
  uncommon: 1,
  rare: 2,
  epic: 3,
  unique: 4,
  legendary: 5,
  quest: 1,
};

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function slugId(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Index the Studio weapon roster by normalised name, keeping the lowest-tier
 * (base) record when a name appears at several tiers.
 */
export function buildMasterWeaponIndex(
  doc: GrudgeMasterWeaponsDoc | undefined,
): Map<string, GrudgeMasterWeapon> {
  const idx = new Map<string, GrudgeMasterWeapon>();
  if (!doc) return idx;
  for (const w of doc.items) {
    const k = norm(w.baseName || w.name);
    const prev = idx.get(k);
    if (!prev || (w.tier ?? 0) < (prev.tier ?? 0)) idx.set(k, w);
  }
  return idx;
}

export function resolveEquipItem(
  slotId: string,
  item: EquipItem,
  weaponIndex: Map<string, GrudgeMasterWeapon>,
): ResolvedEquipItem {
  const apiWeapon = WEAPON_SLOTS.has(slotId)
    ? weaponIndex.get(norm(item.name))
    : undefined;

  if (apiWeapon) {
    const spec: SpecItem = {
      id: `item.${apiWeapon.category}.${slugId(apiWeapon.baseName || apiWeapon.name)}`,
      tier: apiWeapon.tier ?? 0,
      enhancements: [],
      enchantments: [],
    };
    return {
      name: apiWeapon.name,
      rarity: item.rarity,
      iconPath: apiWeapon.iconUrl.replace(/^\//, ""),
      uuid: apiWeapon.uuid,
      tier: apiWeapon.tier ?? null,
      tierLabel: apiWeapon.tierLabel ?? null,
      accent: apiWeapon.tierColor || "",
      source: "grudge-studio",
      spec,
      apiWeapon,
    };
  }

  // No Studio feed for armour/jewelry/consumables — mint a deterministic id.
  const tier = RARITY_TIER[String(item.rarity ?? "").toLowerCase()] ?? 0;
  const spec: SpecItem = {
    id: `item.${slotId}.${slugId(item.name)}`,
    tier,
    enhancements: [],
    enchantments: [],
  };
  return {
    name: item.name,
    rarity: item.rarity,
    iconPath: item.path.replace(/^\//, ""),
    uuid: itemFingerprint(spec),
    tier: null,
    tierLabel: null,
    accent: "",
    source: "derived",
    spec,
  };
}

/**
 * Resolve a full per-entity loadout into Studio-backed, deterministically
 * identified items plus the rolled-up loadout hash and character id.
 */
export function resolveLoadout(
  characterSeed: string,
  equipment: Record<string, EquipItem | null>,
  doc: GrudgeMasterWeaponsDoc | undefined,
): ResolvedLoadout {
  const idx = buildMasterWeaponIndex(doc);
  const items: Record<string, ResolvedEquipItem | null> = {};
  const specEquip: Record<string, SpecItem> = {};
  let equippedCount = 0;
  let studioCount = 0;

  for (const [slotId, item] of Object.entries(equipment)) {
    if (!item) {
      items[slotId] = null;
      continue;
    }
    const r = resolveEquipItem(slotId, item, idx);
    items[slotId] = r;
    specEquip[slotId] = r.spec;
    equippedCount++;
    if (r.source === "grudge-studio") studioCount++;
  }

  return {
    items,
    hash: equippedCount > 0 ? equipmentHash(specEquip) : null,
    characterId: grudgeId(characterSeed),
    equippedCount,
    studioCount,
  };
}
