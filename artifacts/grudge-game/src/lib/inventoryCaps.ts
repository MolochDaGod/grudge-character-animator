/* ============================================================================
 * Inventory capacity — production rules for /game/panel bag grid.
 *
 * Heroes start with 36 base cells. Up to 4 bag-expansion slots accept catalog
 * tool items (harvest kits / satchels); each equipped bag adds 9 more cells.
 * ========================================================================== */

import type { GearState, InvItem } from "@/lib/inventory";

/** Base inventory cells every hero receives at creation. */
export const BASE_INVENTORY_SLOTS = 36;

/** Equipable bag-expansion slots (drag a catalog tool here to grow the grid). */
export const BAG_EXPANSION_SLOT_COUNT = 4;

/** Extra inventory cells granted per bag-expansion tool. */
export const SLOTS_PER_BAG_EXPANSION = 9;

/** Catalog item types that can be placed in a bag-expansion slot. */
const BAG_EXPANSION_TYPES = new Set(["tool"]);

export function canEquipBagExpansion(item: InvItem): boolean {
  return BAG_EXPANSION_TYPES.has(item.invKind) || (item.bagCapacity ?? 0) > 0;
}

export function bagCapacityBonus(item: InvItem | null | undefined): number {
  if (!item) return 0;
  const cap = item.bagCapacity ?? 0;
  if (cap > 0) return cap;
  if (item.invKind === "tool") return SLOTS_PER_BAG_EXPANSION;
  return 0;
}

export function inventoryCapacity(gear: GearState): number {
  const bonus = (gear.bagExpansions ?? []).reduce(
    (sum, item) => sum + bagCapacityBonus(item),
    0,
  );
  return BASE_INVENTORY_SLOTS + bonus;
}

export function bagHasRoom(gear: GearState, extra = 1): boolean {
  return gear.bag.length + extra <= inventoryCapacity(gear);
}

export function emptyBagExpansions(): (InvItem | null)[] {
  return Array.from({ length: BAG_EXPANSION_SLOT_COUNT }, () => null);
}