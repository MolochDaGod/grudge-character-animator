import type { EQUIP_SLOT_TEX, Rarity } from "@/components/kit";

/* ============================================================================
 * Canonical equipment slot taxonomy — the single source of truth for which
 * gear slots exist and how they are laid out on the paper doll. Used by both
 * the Character panel (/game/character) and the Main Panel (/game/panel).
 *
 * Layout (per the RPG reference): two columns of six, portrait in the middle.
 *   Left:  Main Hand · Off Hand · Helm · Shoulder · Chest · Hands
 *   Right: Back · Neck · Legs · Feet · Ring · Relic
 * ========================================================================== */

export type EquipSlotId =
  | "mainhand" | "offhand" | "helm" | "shoulder" | "chest" | "hands"
  | "back" | "neck" | "legs" | "feet" | "ring" | "relic";

export interface CanonicalSlotDef {
  id: EquipSlotId;
  label: string;
  emoji: string;
  /** Kit slot-art key (maps to the engraved Character_Window slot PNG). */
  tex: keyof typeof EQUIP_SLOT_TEX;
}

export const LEFT_SLOT_IDS: EquipSlotId[] = ["mainhand", "offhand", "helm", "shoulder", "chest", "hands"];
export const RIGHT_SLOT_IDS: EquipSlotId[] = ["back", "neck", "legs", "feet", "ring", "relic"];
export const ALL_SLOT_IDS: EquipSlotId[] = [...LEFT_SLOT_IDS, ...RIGHT_SLOT_IDS];

export const CANONICAL_SLOTS: Record<EquipSlotId, CanonicalSlotDef> = {
  mainhand: { id: "mainhand", label: "Main Hand", emoji: "\u2694", tex: "Weapon" },
  offhand: { id: "offhand", label: "Off Hand", emoji: "\u{1F6E1}", tex: "Shield" },
  helm: { id: "helm", label: "Helm", emoji: "\u{1FA96}", tex: "Head" },
  shoulder: { id: "shoulder", label: "Shoulder", emoji: "\u{1F9BE}", tex: "Shoulders" },
  chest: { id: "chest", label: "Chest", emoji: "\u{1F94B}", tex: "Chest" },
  hands: { id: "hands", label: "Hands", emoji: "\u{1F9E4}", tex: "Gloves" },
  back: { id: "back", label: "Back", emoji: "\u{1F9E3}", tex: "Shirt" },
  neck: { id: "neck", label: "Neck", emoji: "\u{1F4FF}", tex: "Necklace" },
  legs: { id: "legs", label: "Legs", emoji: "\u{1F456}", tex: "Pants" },
  feet: { id: "feet", label: "Feet", emoji: "\u{1F45F}", tex: "Boots" },
  ring: { id: "ring", label: "Ring", emoji: "\u{1F48D}", tex: "Finger" },
  relic: { id: "relic", label: "Relic", emoji: "\u{1F52E}", tex: "Trinket" },
};

export interface LoadoutItem {
  name: string;
  /** CDN icon path (relative to the ObjectStore base). */
  path: string;
  rarity: Rarity;
}

/** Object-store CDN that hosts the gear icon art. */
export const GEAR_CDN = "https://molochdagod.github.io/ObjectStore";
export const gearIcon = (p: string) => `${GEAR_CDN}/${p.replace(/^\//, "")}`;

/**
 * Representative warlord loadout shown on the Character paper doll. Armour icons
 * resolve against the verified-live ObjectStore slot icon families (helm,
 * shoulder, chest, … under `icons/armor/`; shields under `icons/weapons/`). Only
 * the relic slot has no authored art for this asset pack (the `Relic_*` family
 * 404s), so it is intentionally left empty and the engraved kit slot shows
 * through. Any path that 404s degrades to an on-theme vector (never a broken box).
 */
export const SAMPLE_LOADOUT: Partial<Record<EquipSlotId, LoadoutItem>> = {
  mainhand: { name: "Bloodfeud Blade", path: "icons/weapons/Sword_12.png", rarity: "legendary" },
  offhand: { name: "Bulwark Plate", path: "icons/weapons/shield_01.png", rarity: "epic" },
  helm: { name: "War Helm", path: "icons/armor/Helm_03.png", rarity: "rare" },
  shoulder: { name: "Iron Pauldrons", path: "icons/armor/Shoulder_08.png", rarity: "rare" },
  chest: { name: "Ashen Cuirass", path: "icons/armor_full/Chest_04.png", rarity: "epic" },
  hands: { name: "Forge Grips", path: "icons/armor_full/Gloves_06.png", rarity: "rare" },
  back: { name: "Warden Cloak", path: "icons/armor_full/Back_02.png", rarity: "rare" },
  neck: { name: "Oath Medallion", path: "icons/armor/necklace_01.png", rarity: "epic" },
  legs: { name: "Plated Greaves", path: "icons/armor/Pants_02.png", rarity: "rare" },
  feet: { name: "March Greaves", path: "icons/armor_full/Boots_11.png", rarity: "rare" },
  ring: { name: "Sigil Band", path: "icons/armor/Ring_01.png", rarity: "uncommon" },
};
