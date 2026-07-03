import type { Rarity } from "@/components/kit";
import {
  type EquipSlotId,
  type LoadoutItem,
  SAMPLE_LOADOUT,
} from "@/lib/equipmentSlots";

/* ============================================================================
 * Mutable player inventory — the data model behind the interactive equipment
 * loadout (paper doll + bag) shared by /game/character and /game/panel.
 *
 * Neither of the legacy equipment sources (the static SAMPLE_LOADOUT on the
 * character page or the per-entity ENTITY_EQUIPMENT catalog in the panel) was
 * mutable. This module adds a single, persisted, player-scoped gear state with
 * pure operations so equip / unequip / swap / drop / drag-drop all work and the
 * logic stays testable in isolation.
 * ========================================================================== */

export interface InvItem extends LoadoutItem {
  /** Stable unique instance id. */
  id: string;
  /** Which equipment slot this item fits into. */
  slot: EquipSlotId;
  /** Optional authored stats; otherwise derived from slot kind × rarity. */
  stats?: Record<string, number>;
}

export interface GearState {
  /** Currently worn gear, keyed by slot. */
  equipped: Partial<Record<EquipSlotId, InvItem>>;
  /** Unequipped items available to swap in. */
  bag: InvItem[];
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

export const STARTER_EQUIPPED: Partial<Record<EquipSlotId, InvItem>> =
  Object.fromEntries(
    (Object.entries(SAMPLE_LOADOUT) as [EquipSlotId, LoadoutItem][]).map(
      ([slot, it]) => [slot, { ...it, id: `eq-${slot}`, slot }],
    ),
  ) as Partial<Record<EquipSlotId, InvItem>>;

// Icon paths use verified-live ObjectStore art. Staves (no `Staff_*` art on the
// CDN) and the relic family (no `Relic_*` art) are left empty so they degrade
// straight to an on-theme vector glyph instead of fetching a 404.
export const STARTER_BAG: InvItem[] = [
  { id: "bag-wraithfang", name: "Wraithfang", path: "icons/weapons/Sword_07.png", rarity: "rare", slot: "mainhand" },
  { id: "bag-gorehowl", name: "Gorehowl", path: "icons/weapons/Axe_03.png", rarity: "legendary", slot: "mainhand" },
  { id: "bag-shadowflight", name: "Shadowflight Bow", path: "icons/weapons/Bow_08.png", rarity: "legendary", slot: "mainhand" },
  { id: "bag-emberwrath", name: "Emberwrath Staff", path: "", rarity: "legendary", slot: "mainhand" },
  { id: "bag-glacial", name: "Glacial Spire", path: "", rarity: "epic", slot: "mainhand" },
  { id: "bag-aegis", name: "Aegis Wall", path: "icons/weapons/shield_02.png", rarity: "rare", slot: "offhand" },
  { id: "bag-scouthood", name: "Scout Hood", path: "icons/armor/Helm_01.png", rarity: "uncommon", slot: "helm" },
  { id: "bag-shadowweave", name: "Shadowweave Vest", path: "icons/armor_full/Chest_09.png", rarity: "epic", slot: "chest" },
  { id: "bag-archergloves", name: "Archer Gloves", path: "icons/armor_full/Gloves_06.png", rarity: "common", slot: "hands" },
  { id: "bag-padded", name: "Padded Leggings", path: "icons/armor/Pants_05.png", rarity: "uncommon", slot: "legs" },
  { id: "bag-tracker", name: "Tracker Boots", path: "icons/armor_full/Boots_11.png", rarity: "uncommon", slot: "feet" },
  { id: "bag-eagleeye", name: "Eagle Eye Charm", path: "icons/armor/necklace_02.png", rarity: "rare", slot: "neck" },
  { id: "bag-hawkring", name: "Hawk Ring", path: "icons/armor/Ring_03.png", rarity: "uncommon", slot: "ring" },
  { id: "bag-ironpauldron", name: "Iron Pauldrons", path: "icons/armor/Shoulder_12.png", rarity: "common", slot: "shoulder" },
  { id: "bag-soullantern", name: "Soul Lantern", path: "", rarity: "epic", slot: "relic" },
  { id: "bag-camocloak", name: "Camo Cloak", path: "icons/armor_full/Back_02.png", rarity: "rare", slot: "back" },
];

export const STARTER_GEAR: GearState = {
  equipped: STARTER_EQUIPPED,
  bag: STARTER_BAG,
};

/** Fresh hero — no worn gear and an empty bag (unarmed race start). */
export const EMPTY_GEAR: GearState = {
  equipped: {},
  bag: [],
};

/* --- Pure operations ------------------------------------------------------- */

/** Equip a bag item into its slot; any item already worn there returns to bag. */
export function equipFromBag(state: GearState, itemId: string): GearState {
  const item = state.bag.find((i) => i.id === itemId);
  if (!item) return state;
  const bag = state.bag.filter((i) => i.id !== itemId);
  const prev = state.equipped[item.slot];
  if (prev) bag.push(prev);
  return { equipped: { ...state.equipped, [item.slot]: item }, bag };
}

/** Move the item worn in `slot` back into the bag. */
export function unequipSlot(state: GearState, slot: EquipSlotId): GearState {
  const item = state.equipped[slot];
  if (!item) return state;
  const equipped = { ...state.equipped };
  delete equipped[slot];
  return { equipped, bag: [...state.bag, item] };
}

/** Permanently remove a bag item. */
export function dropBagItem(state: GearState, itemId: string): GearState {
  if (!state.bag.some((i) => i.id === itemId)) return state;
  return { ...state, bag: state.bag.filter((i) => i.id !== itemId) };
}

/** Permanently remove the item worn in `slot`. */
export function dropEquipped(state: GearState, slot: EquipSlotId): GearState {
  if (!state.equipped[slot]) return state;
  const equipped = { ...state.equipped };
  delete equipped[slot];
  return { ...state, equipped };
}
