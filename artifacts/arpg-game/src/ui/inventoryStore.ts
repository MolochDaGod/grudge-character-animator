// ── Inventory + shop state (persisted) ───────────────────────────────────────
//
// Backs the Kasaya-framed inventory grid and gun-range shop. Weapons map to the
// live WEAPONS catalog; consumables use the Kasaya icon set.

import { WEAPONS, WEAPONS_BY_ID } from "@workspace/character-kit";
import { setEnabled, setWeaponId } from "../scene/weaponState";

export type ItemCategory = "all" | "weapons" | "potions" | "armors" | "crafting" | "abilities";

export type EquipSlot =
  | "helm"
  | "neck"
  | "armour"
  | "bracelet"
  | "ring"
  | "legs"
  | "boot"
  | "primary";

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  icon: string;
  /** Shop buy price; 0 = not sold. */
  price: number;
  /** Shop sell price. */
  sellPrice: number;
  stackable: boolean;
  description: string;
  /** Links to WEAPONS id when this is a firearm/melee item. */
  weaponId?: string;
}

export interface InventorySlot {
  itemId: string | null;
  qty: number;
}

const STORAGE_KEY = "arpg-inventory:v1";

const BASE_PATH = (import.meta.env.BASE_URL ?? "/").replace(/\/+$/, "");

export function kasayaAsset(file: string): string {
  const base = BASE_PATH ? `${BASE_PATH}/ui/kasaya` : "/ui/kasaya";
  return `${base}/${file}`;
}

/** Starter shop catalog — weapons from character-kit + consumables. */
export const SHOP_CATALOG: InventoryItem[] = [
  ...WEAPONS.map((w) => ({
    id: `shop-${w.id}`,
    name: w.label,
    category: "weapons" as const,
    icon: kasayaAsset("cat-weapons.png"),
    price: priceForWeapon(w.id),
    sellPrice: Math.floor(priceForWeapon(w.id) * 0.4),
    stackable: false,
    description: `${w.kind} · ${w.twoHanded ? "two-handed" : "one-handed"}`,
    weaponId: w.id,
  })),
  {
    id: "shop-health-potion",
    name: "Health Potion",
    category: "potions",
    icon: kasayaAsset("cat-potions.png"),
    price: 25,
    sellPrice: 10,
    stackable: true,
    description: "Restores vitality after a rough run.",
  },
  {
    id: "shop-stamina-draft",
    name: "Stamina Draft",
    category: "potions",
    icon: kasayaAsset("icons/image-aa428755-9004-4d10-b740-2fbf0d176f5e.png"),
    price: 18,
    sellPrice: 7,
    stackable: true,
    description: "Short sprint boost for the obstacle course.",
  },
  {
    id: "shop-range-pass",
    name: "Range Pass",
    category: "abilities",
    icon: kasayaAsset("icons/image-08c372da-9651-4834-b7fc-92757335db6b.png"),
    price: 50,
    sellPrice: 20,
    stackable: true,
    description: "Unlocks timed challenge multiplier +1 for one run.",
  },
  {
    id: "shop-plate-vest",
    name: "Plate Vest",
    category: "armors",
    icon: kasayaAsset("slot-armour.png"),
    price: 120,
    sellPrice: 48,
    stackable: false,
    description: "Chest armor slot — cosmetic for now.",
  },
  {
    id: "shop-herb-bundle",
    name: "Herb Bundle",
    category: "crafting",
    icon: kasayaAsset("icons/image-aa428755-9004-4d10-b740-2fbf0d176f5e.png"),
    price: 12,
    sellPrice: 4,
    stackable: true,
    description: "Crafting reagent for future recipes.",
  },
];

function priceForWeapon(id: string): number {
  switch (id) {
    case "pistol":
      return 80;
    case "shotgun":
      return 140;
    case "rifle_semi":
    case "rifle_auto":
      return 160;
    case "marksman":
      return 200;
    case "sniper":
      return 280;
    case "bow":
      return 150;
    case "grenade":
      return 35;
    default:
      return 100;
  }
}

const CATALOG_BY_ID: Record<string, InventoryItem> = Object.fromEntries(
  SHOP_CATALOG.map((i) => [i.id, i]),
);

export interface InventoryState {
  gold: number;
  /** 8×5 grid = 40 slots */
  bag: InventorySlot[];
  equipped: Partial<Record<EquipSlot, string | null>>;
  selectedBagIndex: number | null;
  shopCategory: ItemCategory;
}

const BAG_SIZE = 40;

function emptyBag(): InventorySlot[] {
  return Array.from({ length: BAG_SIZE }, () => ({ itemId: null, qty: 0 }));
}

function starterBag(): InventorySlot[] {
  const bag = emptyBag();
  bag[0] = { itemId: "shop-pistol", qty: 1 };
  bag[1] = { itemId: "shop-health-potion", qty: 3 };
  return bag;
}

function loadState(): InventoryState {
  const fallback: InventoryState = {
    gold: 500,
    bag: starterBag(),
    equipped: { primary: "shop-pistol" },
    selectedBagIndex: 0,
    shopCategory: "all",
  };
  if (typeof localStorage === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const saved = JSON.parse(raw) as Partial<InventoryState>;
    return {
      ...fallback,
      ...saved,
      bag: saved.bag?.length === BAG_SIZE ? saved.bag : fallback.bag,
    };
  } catch {
    return fallback;
  }
}

let state: InventoryState = loadState();
const listeners = new Set<() => void>();

function emit(): void {
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota */
    }
  }
  for (const l of listeners) l();
}

export function subscribeInventory(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getInventoryState(): InventoryState {
  return state;
}

export function setShopCategory(cat: ItemCategory): void {
  state = { ...state, shopCategory: cat };
  emit();
}

export function selectBagSlot(index: number | null): void {
  state = { ...state, selectedBagIndex: index };
  emit();
}

function firstEmptySlot(): number {
  return state.bag.findIndex((s) => s.itemId === null);
}

function addToBag(itemId: string, qty = 1): boolean {
  const item = CATALOG_BY_ID[itemId];
  if (!item) return false;
  const bag = state.bag.map((s) => ({ ...s }));

  if (item.stackable) {
    const existing = bag.findIndex((s) => s.itemId === itemId);
    if (existing >= 0) {
      bag[existing] = { itemId, qty: bag[existing].qty + qty };
      state = { ...state, bag };
      emit();
      return true;
    }
  }

  const empty = bag.findIndex((s) => s.itemId === null);
  if (empty < 0) return false;
  bag[empty] = { itemId, qty };
  state = { ...state, bag };
  emit();
  return true;
}

export function buyItem(itemId: string): boolean {
  const item = CATALOG_BY_ID[itemId];
  if (!item || state.gold < item.price) return false;
  if (!addToBag(itemId, 1)) return false;
  state = { ...state, gold: state.gold - item.price };
  emit();
  return true;
}

export function sellSelected(): boolean {
  const idx = state.selectedBagIndex;
  if (idx === null) return false;
  const slot = state.bag[idx];
  if (!slot.itemId) return false;
  const item = CATALOG_BY_ID[slot.itemId];
  if (!item) return false;

  const bag = state.bag.map((s) => ({ ...s }));
  if (item.stackable && slot.qty > 1) {
    bag[idx] = { itemId: slot.itemId, qty: slot.qty - 1 };
  } else {
    bag[idx] = { itemId: null, qty: 0 };
    if (state.equipped.primary === slot.itemId) {
      state = { ...state, equipped: { ...state.equipped, primary: null } };
    }
  }
  state = { ...state, bag, gold: state.gold + item.sellPrice };
  emit();
  return true;
}

/**
 * Equip a live weapon catalog id (from wheel / hotbar).
 * Syncs inventory primary slot when a matching shop item exists in the bag.
 */
export function equipWeapon(weaponId: string): boolean {
  if (!WEAPONS_BY_ID[weaponId]) return false;
  setEnabled(true);
  setWeaponId(weaponId);
  const bagMatch = state.bag.find(
    (s) => s.itemId && CATALOG_BY_ID[s.itemId]?.weaponId === weaponId,
  );
  state = {
    ...state,
    equipped: {
      ...state.equipped,
      primary: bagMatch?.itemId ?? `shop-${weaponId}`,
    },
  };
  emit();
  return true;
}

/** Equip selected bag item as primary weapon (if it maps to WEAPONS). */
export function equipSelected(): boolean {
  const idx = state.selectedBagIndex;
  if (idx === null) return false;
  const slot = state.bag[idx];
  if (!slot.itemId) return false;
  const item = CATALOG_BY_ID[slot.itemId];
  if (!item?.weaponId || !WEAPONS_BY_ID[item.weaponId]) return false;
  return equipWeapon(item.weaponId);
}

export function itemAt(index: number): { item: InventoryItem; qty: number } | null {
  const slot = state.bag[index];
  if (!slot?.itemId) return null;
  const item = CATALOG_BY_ID[slot.itemId];
  if (!item) return null;
  return { item, qty: slot.qty };
}

export function shopItemsForCategory(cat: ItemCategory): InventoryItem[] {
  if (cat === "all") return SHOP_CATALOG;
  return SHOP_CATALOG.filter((i) => i.category === cat);
}

export const SHOP_CATEGORIES: { id: ItemCategory; label: string; icon: string }[] = [
  { id: "all", label: "All", icon: kasayaAsset("cat-all.png") },
  { id: "weapons", label: "Weapons", icon: kasayaAsset("cat-weapons.png") },
  { id: "potions", label: "Potions", icon: kasayaAsset("cat-potions.png") },
  { id: "armors", label: "Armor", icon: kasayaAsset("cat-armors.png") },
  { id: "crafting", label: "Craft", icon: kasayaAsset("cat-crafting.png") },
  { id: "abilities", label: "Abilities", icon: kasayaAsset("cat-abilities.png") },
];