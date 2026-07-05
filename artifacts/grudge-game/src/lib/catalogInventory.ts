/* ============================================================================
 * Canonical inventory builder — master-items.json → panel InvItem rows.
 *
 * Icons come from the live Grudge Studio ObjectStore feed (per-item iconUrl).
 * No emoji, no invented paths, no PanelData placeholders.
 * ========================================================================== */

import type { Rarity } from "@/components/kit";
import type { EquipSlotId } from "@/lib/equipmentSlots";
import { GRUDGE_API_BASE } from "@/lib/grudge-api/client";
import type { GrudgeItem, GrudgeItemsDoc } from "@/lib/grudge-api/types";
import type { InvItem } from "@/lib/inventory";
import { emptyBagExpansions } from "@/lib/inventoryCaps";
import type { GearState } from "@/lib/inventory";

export type InvKind = InvItem["invKind"];

const TIER_RARITY: Record<string, Rarity> = {
  Starter: "common",
  Common: "common",
  Uncommon: "uncommon",
  Rare: "rare",
  Epic: "epic",
  Heroic: "legendary",
  Mythic: "legendary",
  Ancient: "legendary",
  Legendary: "legendary",
};

/** Normalize API iconUrl to a path GearImg understands (relative or absolute). */
export function iconPathFromCatalog(iconUrl: string | null | undefined): string {
  if (!iconUrl) return "";
  if (iconUrl.startsWith("http://") || iconUrl.startsWith("https://")) {
    if (iconUrl.startsWith(GRUDGE_API_BASE)) {
      return iconUrl.slice(GRUDGE_API_BASE.length).replace(/^\//, "");
    }
    return iconUrl;
  }
  return iconUrl.replace(/^\//, "");
}

function rarityFromCatalog(item: GrudgeItem): Rarity {
  if (item.tierLabel && TIER_RARITY[item.tierLabel]) {
    return TIER_RARITY[item.tierLabel];
  }
  if (item.tier <= 0) return "common";
  if (item.tier <= 2) return "uncommon";
  if (item.tier <= 4) return "rare";
  if (item.tier <= 6) return "epic";
  return "legendary";
}

function invKindFromCatalog(item: GrudgeItem): InvKind {
  const t = String(item.type ?? "").toLowerCase();
  if (t === "weapon" || t === "armor") return "gear";
  if (t === "tool") return "tool";
  if (t === "food") return "food";
  if (t === "potion") return "potion";
  if (t === "consumable") return "consumable";
  if (t === "material") return "material";
  return "resource";
}

function equipSlotFromCatalog(item: GrudgeItem): EquipSlotId {
  const wt = String(item.weaponType ?? "").toUpperCase();
  const cat = String(item.category ?? "").toLowerCase();
  if (wt === "SHIELD" || cat.includes("offhand") || cat.includes("shield")) {
    return "offhand";
  }
  if (item.type === "weapon" || item.type === "tool") return "mainhand";

  const name = item.name.toLowerCase();
  if (/\bhelm\b|helmet/.test(name)) return "helm";
  if (/shoulder|pauldron/.test(name)) return "shoulder";
  if (/\bchest\b|cuirass|vest|plate\b/.test(name)) return "chest";
  if (/glove|gauntlet|hand/.test(name)) return "hands";
  if (/cloak|back|mantle/.test(name)) return "back";
  if (/neck|amulet|medallion|pendant/.test(name)) return "neck";
  if (/leg|greave|pant/.test(name)) return "legs";
  if (/boot|feet|greave/.test(name)) return "feet";
  if (/\bring\b|band\b/.test(name)) return "ring";
  if (/relic|talisman|charm|lantern/.test(name)) return "relic";
  return "chest";
}

function catalogStats(item: GrudgeItem): Record<string, number> | undefined {
  if (!item.stats) return undefined;
  const out: Record<string, number> = {};
  if (item.stats.damage != null) out.damage = item.stats.damage;
  if (item.stats.crit != null) out.criticalChance = item.stats.crit;
  if (item.stats.block != null) out.block = item.stats.block;
  if (item.stats.defense != null) out.defense = item.stats.defense;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Map one canonical catalog row to a bag/equipment instance. */
export function invItemFromCatalog(item: GrudgeItem, instanceSuffix?: string): InvItem {
  const invKind = invKindFromCatalog(item);
  const stackable = invKind !== "gear";
  return {
    id: instanceSuffix ? `${item.uuid}::${instanceSuffix}` : item.uuid,
    catalogUuid: item.uuid,
    catalogId: item.id ?? item.uuid,
    name: item.name,
    path: iconPathFromCatalog(item.iconUrl),
    rarity: rarityFromCatalog(item),
    slot: equipSlotFromCatalog(item),
    invKind,
    tier: item.tier ?? 0,
    qty: 1,
    stackable,
    bagCapacity: 0,
    stats: catalogStats(item),
  };
}

const byCatalogId = (doc: GrudgeItemsDoc) => {
  const m = new Map<string, GrudgeItem>();
  for (const it of doc.items) {
    if (it.id) m.set(it.id, it);
    m.set(it.uuid, it);
  }
  return m;
};

/**
 * Production hero starter loadout: 36 canonical cells (unarmed — nothing worn).
 *   • 15× tier-0 runtime weapon/tool prefabs
 *   • 12× consumables
 *   • 9× tier-1 food
 */
export function buildHeroStarterBag(doc: GrudgeItemsDoc): InvItem[] {
  const t0 = doc.items.filter((i) => i.tier === 0 && i.runtimePrefab);
  const consumables = doc.items.filter((i) => i.type === "consumable");
  const food = doc.items.filter((i) => i.type === "food" && i.tier === 1);

  const picked: GrudgeItem[] = [];
  for (const row of t0) {
    if (picked.length >= 15) break;
    picked.push(row);
  }
  for (const row of consumables) {
    if (picked.length >= 27) break;
    picked.push(row);
  }
  for (const row of food) {
    if (picked.length >= 36) break;
    picked.push(row);
  }

  return picked.map((row, i) => invItemFromCatalog(row, `starter-${i}`));
}

/** Resolve stored inventory rows (API shape) against the live catalog. */
export function hydrateBagFromCatalog(
  doc: GrudgeItemsDoc,
  rows: Array<{ itemId: string; quantity: number; tier?: number }>,
): InvItem[] {
  const idx = byCatalogId(doc);
  const out: InvItem[] = [];
  for (const row of rows) {
    const cat = idx.get(row.itemId);
    if (!cat) continue;
    const item = invItemFromCatalog(cat, `inv-${out.length}`);
    item.qty = Math.max(1, row.quantity ?? 1);
    if (row.tier != null) item.tier = row.tier;
    out.push(item);
  }
  return out;
}

export function enrichGearFromCatalog(
  doc: GrudgeItemsDoc,
  gear: GearState,
): GearState {
  const idx = byCatalogId(doc);
  const enrich = (item: InvItem): InvItem => {
    const cat = idx.get(item.catalogUuid ?? item.catalogId ?? item.id);
    if (!cat) return item;
    const base = invItemFromCatalog(cat, item.id.split("::")[1]);
    return { ...base, id: item.id, qty: item.qty ?? 1 };
  };

  const equipped: GearState["equipped"] = {};
  for (const [slot, item] of Object.entries(gear.equipped)) {
    if (item) equipped[slot as EquipSlotId] = enrich(item);
  }

  return {
    equipped,
    bag: gear.bag.map(enrich),
    bagExpansions: (gear.bagExpansions ?? emptyBagExpansions()).map((item) =>
      item ? enrich(item) : null,
    ),
  };
}

export function gearToInventoryRows(gear: GearState): Array<{
  itemId: string;
  quantity: number;
  tier?: number;
}> {
  return gear.bag.map((item) => ({
    itemId: item.catalogUuid ?? item.catalogId ?? item.id,
    quantity: item.qty ?? 1,
    tier: item.tier,
  }));
}