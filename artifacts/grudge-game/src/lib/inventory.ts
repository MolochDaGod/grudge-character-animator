import type { Rarity } from "@/components/kit";
import {
  type EquipSlotId,
  type LoadoutItem,
} from "@/lib/equipmentSlots";
import {
  bagHasRoom,
  canEquipBagExpansion,
  emptyBagExpansions,
  inventoryCapacity,
} from "@/lib/inventoryCaps";

/* ============================================================================
 * Mutable player inventory ΓÇö the data model behind the interactive equipment
 * loadout (paper doll + bag) shared by /game/character and /game/panel.
 *
 * Neither of the legacy equipment sources (the static SAMPLE_LOADOUT on the
 * character page or the per-entity ENTITY_EQUIPMENT catalog in the panel) was
 * mutable. This module adds a single, persisted, player-scoped gear state with
 * pure operations so equip / unequip / swap / drop / drag-drop all work and the
 * logic stays testable in isolation.
 * ========================================================================== */

export type InvKind =
  | "gear"
  | "consumable"
  | "food"
  | "potion"
  | "tool"
  | "material"
  | "resource";

export interface InvItem extends LoadoutItem {
  /** Stable unique instance id. */
  id: string;
  /** Equipment paper-doll slot (gear) or best-fit slot for drag hints. */
  slot: EquipSlotId;
  /** Canonical catalog kind from master-items.json. */
  invKind: InvKind;
  /** Grudge Studio ITEM-ΓÇª uuid from master-items.json. */
  catalogUuid?: string;
  /** Catalog slug id (e.g. t0-sword). */
  catalogId?: string;
  /** Stack size when stackable (consumables, food, materials). */
  qty?: number;
  stackable?: boolean;
  /** Authored tier from the catalog (T0ΓÇôT8). */
  tier?: number;
  /** When placed in a bag-expansion slot, adds this many inventory cells. */
  bagCapacity?: number;
  /** Optional authored stats; otherwise derived from slot kind ├ù rarity. */
  stats?: Record<string, number>;
}

export interface GearState {
  /** Currently worn gear, keyed by slot. */
  equipped: Partial<Record<EquipSlotId, InvItem>>;
  /** Unequipped items available to swap in. */
  bag: InvItem[];
  /** Up to 4 equipable bags ΓÇö each catalog tool adds more inventory cells. */
  bagExpansions: (InvItem | null)[];
}

const RARITY_MULT: Record<Rarity, number> = {
  common: 1,
  uncommon: 1.5,
  rare: 2.2,
  epic: 3.1,
  legendary: 4.2,
};

type SlotKind = "weapon" | "offhand" | "armor" | "jewelry";
const SLOT_KIND: Record<EquipSlotId, SlotKind> = {
  mainhand: "weapon",
  offhand: "offhand",
  helm: "armor",
  shoulder: "armor",
  chest: "armor",
  hands: "armor",
  back: "armor",
  legs: "armor",
  feet: "armor",
  neck: "jewelry",
  ring: "jewelry",
  relic: "jewelry",
};

/** Deterministic stat block for an item (authored stats win when present). */
export function itemStats(item: InvItem): Record<string, number> {
  if (item.stats) return item.stats;
  const m = RARITY_MULT[item.rarity] ?? 1;
  switch (SLOT_KIND[item.slot]) {
    case "weapon":
      return { damage: Math.round(14 * m), criticalChance: Math.round(3 * m) };
    case "offhand":
      return { block: Math.round(9 * m), defense: Math.round(6 * m) };
    case "armor":
      return { defense: Math.round(10 * m), health: Math.round(22 * m) };
    case "jewelry":
      return { mana: Math.round(16 * m), resistance: Math.round(5 * m) };
  }
}

/** Number of slots currently filled. */
export const equippedCount = (g: GearState): number =>
  Object.values(g.equipped).filter(Boolean).length;

/* --- Seeds ----------------------------------------------------------------- */

/** Fresh hero — unarmed, empty expansions; bag filled from catalog at init. */
export const EMPTY_GEAR: GearState = {
  equipped: {},
  bag: [],
  bagExpansions: emptyBagExpansions(),
};

/**
 * Default panel gear shell (unarmed). Prefer ensureHeroStarterGear / catalog
 * hydrate for real bag contents; this is the safe pre-fetch placeholder.
 */
export const STARTER_GEAR: GearState = {
  equipped: {},
  bag: [],
  bagExpansions: emptyBagExpansions(),
};

export { inventoryCapacity, bagHasRoom, canEquipBagExpansion };

/* --- Pure operations ------------------------------------------------------- */

/** Equip a bag item into its slot; any item already worn there returns to bag. */
export function equipFromBag(state: GearState, itemId: string): GearState {
  const item = state.bag.find((i) => i.id === itemId);
  if (!item || item.invKind !== "gear") return state;
  const bag = state.bag.filter((i) => i.id !== itemId);
  const prev = state.equipped[item.slot];
  if (prev && !bagHasRoom({ ...state, bag }, 1)) return state;
  if (prev) bag.push(prev);
  return { equipped: { ...state.equipped, [item.slot]: item }, bag, bagExpansions: state.bagExpansions };
}

/** Place a catalog tool into a bag-expansion slot (adds inventory capacity). */
export function equipBagExpansion(
  state: GearState,
  expansionIndex: number,
  itemId: string,
): GearState {
  if (expansionIndex < 0 || expansionIndex >= state.bagExpansions.length) return state;
  const item = state.bag.find((i) => i.id === itemId);
  if (!item || !canEquipBagExpansion(item)) return state;
  const bag = state.bag.filter((i) => i.id !== itemId);
  const prev = state.bagExpansions[expansionIndex];
  if (prev && !bagHasRoom({ ...state, bag }, 1)) return state;
  const bagExpansions = [...state.bagExpansions];
  if (prev) bag.push(prev);
  bagExpansions[expansionIndex] = item;
  return { ...state, bag, bagExpansions };
}

/** Remove a bag-expansion item back into the inventory (if there is room). */
export function unequipBagExpansion(state: GearState, expansionIndex: number): GearState {
  const item = state.bagExpansions[expansionIndex];
  if (!item) return state;
  if (!bagHasRoom(state, 1)) return state;
  const bagExpansions = [...state.bagExpansions];
  bagExpansions[expansionIndex] = null;
  return { ...state, bag: [...state.bag, item], bagExpansions };
}

/** Move the item worn in `slot` back into the bag. */
export function unequipSlot(state: GearState, slot: EquipSlotId): GearState {
  const item = state.equipped[slot];
  if (!item) return state;
  const equipped = { ...state.equipped };
  delete equipped[slot];
  return { equipped, bag: [...state.bag, item], bagExpansions: state.bagExpansions };
}

/** Permanently remove a bag item. */
export function dropBagItem(state: GearState, itemId: string): GearState {
  if (!state.bag.some((i) => i.id === itemId)) return state;
  return { ...state, bag: state.bag.filter((i) => i.id !== itemId), bagExpansions: state.bagExpansions };
}

/** Permanently remove the item worn in `slot`. */
export function dropEquipped(state: GearState, slot: EquipSlotId): GearState {
  if (!state.equipped[slot]) return state;
  const equipped = { ...state.equipped };
  delete equipped[slot];
  return { ...state, equipped, bagExpansions: state.bagExpansions };
}
