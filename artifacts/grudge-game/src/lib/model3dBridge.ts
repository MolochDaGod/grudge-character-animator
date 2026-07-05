/* ============================================================================
 * Bridge between Grudge6 FBX mesh names, model3d JSON (api.grudge-studio.com),
 * and the panel equipment/inventory UI.
 * ========================================================================== */

import type { RaceId } from "@workspace/character-kit";
import { getPreset } from "@workspace/character-kit";
import type { EquipSlotId } from "@/lib/equipmentSlots";
import type { GearState, InvItem } from "@/lib/inventory";

export interface Model3DField {
  baseModelId: string;
  equippedMeshes: Record<string, string>;
  weaponSlots: Record<string, string>;
  faceVariant: string;
  skinColor: string;
  armorColor: string;
  capeEnabled: boolean;
  scale: number;
  renderPipeline?: "grudge6" | "vrm" | "armada_ship" | "sprite2d";
  gameEra?: string;
}

/** Canonical Grudge6 roster — orc, barbarian, undead, elf, dwarf, human. */
export const CANONICAL_GRUDGE6_RACES = [
  { apiId: "orc", kitId: "orcs" as RaceId, label: "Orc" },
  { apiId: "barbarian", kitId: "barbarians" as RaceId, label: "Barbarian" },
  { apiId: "undead", kitId: "undead" as RaceId, label: "Undead" },
  { apiId: "elf", kitId: "high-elves" as RaceId, label: "Elf" },
  { apiId: "dwarf", kitId: "dwarves" as RaceId, label: "Dwarf" },
  { apiId: "human", kitId: "western-kingdoms" as RaceId, label: "Human" },
] as const;

/** API raceId (human/barbarian/…) ↔ character-kit RaceId. */
export const API_RACE_TO_KIT: Record<string, RaceId> = {
  human: "western-kingdoms",
  barbarian: "barbarians",
  elf: "high-elves",
  dwarf: "dwarves",
  orc: "orcs",
  undead: "undead",
};

export const KIT_RACE_TO_API: Record<RaceId, string> = {
  "western-kingdoms": "human",
  barbarians: "barbarian",
  "high-elves": "elf",
  dwarves: "dwarf",
  orcs: "orc",
  undead: "undead",
};

const RACE_PREFIX: Record<RaceId, string> = {
  barbarians: "BRB_",
  dwarves: "DWF_",
  "high-elves": "ELF_",
  orcs: "ORC_",
  undead: "UD_",
  "western-kingdoms": "WK_",
};

/** Unarmed base armor variants per race (from gearPresets unarmed). */
const UNARMED_ARMOR: Record<RaceId, Record<string, string>> = {
  barbarians: { head: "A", body: "B", arms: "A", legs: "A" },
  dwarves: { head: "A", body: "B", arms: "A", legs: "A" },
  "high-elves": { head: "A", body: "B", arms: "A", legs: "A" },
  orcs: { head: "A", body: "A", arms: "A", legs: "A" },
  undead: { head: "A", body: "B", arms: "A", legs: "A" },
  "western-kingdoms": { head: "A", body: "B", arms: "A", legs: "A" },
};

const PANEL_TO_API: Record<EquipSlotId, string> = {
  mainhand: "MainHand",
  offhand: "OffHand",
  helm: "Head",
  chest: "Chest",
  hands: "Hands",
  legs: "Legs",
  feet: "Feet",
  shoulder: "Shoulder",
  back: "Back",
  neck: "Accessory1",
  ring: "Accessory2",
  relic: "Accessory2",
};

const API_TO_PANEL: Record<string, EquipSlotId> = {
  MainHand: "mainhand",
  Weapon: "mainhand",
  OffHand: "offhand",
  Offhand: "offhand",
  Head: "helm",
  Helm: "helm",
  Chest: "chest",
  Hands: "hands",
  Legs: "legs",
  Feet: "feet",
  Shoulder: "shoulder",
  Back: "back",
  Accessory1: "neck",
  Accessory2: "ring",
};

const VARIANT_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I"] as const;

function tierToVariant(tier: number, max = 5): string {
  const idx = Math.min(Math.max(tier, 1), max) - 1;
  return VARIANT_LETTERS[idx] ?? "A";
}

const GRUDA_ARM_SLOT_MAP: Record<string, string> = {
  HEAD: "head",
  CHEST: "body",
  HANDS: "arms",
  LEGS: "legs",
  FEET: "legs",
  SHOULDER: "shoulders",
};

const GRUDA_WPN_MESH_MAP: Record<string, string> = {
  SWORD: "sword",
  AXE: "axe",
  MACE: "hammer",
  DAGGER: "sword",
  STAFF: "staff",
  BOW: "bow",
  HAMMER: "hammer",
  SPEAR: "spear",
  XBOW: "bow",
  GUN: "bow",
  SHIELD: "shield",
  PICK: "pick",
};

/** Parse GRUDA_* / t0_* item id → grudge6 mesh slot + variant. */
export function grudaItemToMesh(
  itemId: string,
): { meshSlot: string; variant: string; isWeapon: boolean } | null {
  const tierMatch = itemId.match(/_T(\d)$/i) || itemId.match(/t(\d)$/i);
  const tier = tierMatch ? parseInt(tierMatch[1], 10) : 1;

  if (itemId.startsWith("GRUDA_ARM_")) {
    const sub = itemId.replace("GRUDA_ARM_", "").split("_")[0].toUpperCase();
    const meshSlot = GRUDA_ARM_SLOT_MAP[sub];
    if (!meshSlot) return null;
    const max = meshSlot === "head" ? 9 : meshSlot === "body" ? 5 : meshSlot === "arms" ? 4 : 3;
    return { meshSlot, variant: tierToVariant(tier, max), isWeapon: false };
  }

  if (itemId.startsWith("GRUDA_WPN_")) {
    const sub = itemId.replace("GRUDA_WPN_", "").split("_")[0].toUpperCase();
    const meshSlot = GRUDA_WPN_MESH_MAP[sub];
    if (!meshSlot) return null;
    const noVariant = ["pick", "spear", "bow"].includes(meshSlot);
    const max = meshSlot === "staff" ? 3 : 2;
    return {
      meshSlot,
      variant: noVariant ? "_default" : tierToVariant(tier, max),
      isWeapon: true,
    };
  }

  if (itemId.startsWith("GRUDA_ACC_")) {
    const sub = itemId.replace("GRUDA_ACC_", "").split("_")[0].toUpperCase();
    if (sub === "BAG" || sub === "BACK") return { meshSlot: "bag", variant: "_default", isWeapon: false };
    if (sub === "QUIVER") return { meshSlot: "quiver", variant: "_default", isWeapon: false };
  }

  const lower = itemId.toLowerCase();
  if (lower.includes("shield")) return { meshSlot: "shield", variant: tierToVariant(tier, 4), isWeapon: true };
  if (lower.includes("bow")) return { meshSlot: "bow", variant: "_default", isWeapon: true };
  if (lower.includes("staff")) return { meshSlot: "staff", variant: tierToVariant(tier, 3), isWeapon: true };
  if (lower.includes("spear")) return { meshSlot: "spear", variant: "_default", isWeapon: true };
  if (lower.includes("axe")) return { meshSlot: "axe", variant: tierToVariant(tier, 2), isWeapon: true };
  if (lower.includes("hammer") || lower.includes("mace")) return { meshSlot: "hammer", variant: tierToVariant(tier, 2), isWeapon: true };
  if (lower.includes("sword") || lower.includes("dagger")) return { meshSlot: "sword", variant: tierToVariant(tier, 2), isWeapon: true };
  if (lower.includes("helm") || lower.includes("head") || lower.includes("hood")) return { meshSlot: "head", variant: tierToVariant(tier, 9), isWeapon: false };
  if (lower.includes("chest") || lower.includes("vest") || lower.includes("robe")) return { meshSlot: "body", variant: tierToVariant(tier, 5), isWeapon: false };
  if (lower.includes("hand") || lower.includes("glove")) return { meshSlot: "arms", variant: tierToVariant(tier, 4), isWeapon: false };
  if (lower.includes("leg") || lower.includes("boot") || lower.includes("feet")) return { meshSlot: "legs", variant: tierToVariant(tier, 3), isWeapon: false };
  if (lower.includes("shoulder") || lower.includes("pauldron")) return { meshSlot: "shoulders", variant: tierToVariant(tier, 2), isWeapon: false };
  if (lower.includes("quiver")) return { meshSlot: "quiver", variant: "_default", isWeapon: false };
  if (lower.includes("bag") || lower.includes("backpack")) return { meshSlot: "bag", variant: "_default", isWeapon: false };

  return null;
}

/** Canonical unarmed FBX mesh names for a race (from @workspace/character-kit gearPresets). */
export function unarmedVisibleMeshes(race: RaceId): string[] {
  return getPreset(race, "unarmed").visibleMeshes;
}

/** model3d JSON for a fresh unarmed hero of the given canonical race. */
export function unarmedModel3d(race: RaceId): Model3DField {
  return defaultModel3d(race, {
    equippedMeshes: { ...UNARMED_ARMOR[race] },
    weaponSlots: {},
    renderPipeline: "grudge6",
  });
}

/** What the live character should render: unarmed base until gear is worn. */
export function starterVisibleMeshes(race: RaceId, gear: GearState): string[] {
  const hasEquipped = Object.values(gear.equipped).some(Boolean);
  if (!hasEquipped) return unarmedVisibleMeshes(race);
  const { model3d } = gearToTruth(race, gear);
  return model3dToVisibleMeshes(race, model3d);
}

export function defaultModel3d(race: RaceId, overrides?: Partial<Model3DField>): Model3DField {
  const prefix = RACE_PREFIX[race];
  return {
    baseModelId: `${prefix}Characters_customizable`,
    equippedMeshes: { ...UNARMED_ARMOR[race] },
    weaponSlots: {},
    faceVariant: "A",
    skinColor: "#ffffff",
    armorColor: "#ffffff",
    capeEnabled: false,
    scale: 1,
    renderPipeline: "grudge6",
    ...overrides,
  };
}

/** Resolve a grudge6 slot+variant to the exact FBX child mesh name for a race. */
function meshNameForSlot(race: RaceId, slot: string, variant: string): string | null {
  const v = variant === "_default" ? "" : variant.toUpperCase();

  switch (race) {
    case "barbarians": {
      const map: Record<string, () => string> = {
        head: () => `BRB_head_${v}`,
        body: () => `BRB_body_${v}`,
        arms: () => `BRB_arms_${v}`,
        legs: () => `BRB_legs_${v}`,
        shoulders: () => `BRB_shoulderpads_${v}`,
        sword: () => `BRB_weapon_sword_${v}`,
        axe: () => `BRB_weapon_axe_${v}`,
        hammer: () => `BRB_weapon_hammer_${v}`,
        staff: () => `BRB_weapon_staff_${v}`,
        bow: () => "BRB_weapon_Bow",
        shield: () => `BRB_Shield_${v}`,
        spear: () => "BRB_weapon_spear",
        pick: () => "BRB_weapon_pick",
        quiver: () => "BRB_Xtra_quiver",
        bag: () => "BRB_Xtra_bag",
      };
      return map[slot]?.() ?? null;
    }
    case "dwarves": {
      const map: Record<string, () => string> = {
        head: () => `DWF_Units_Head_${v}`,
        body: () => `DWF_Units_Body_${v}`,
        arms: () => `DWF_Units_Arms_${v}`,
        legs: () => `DWF_Units_Legs_${v}`,
        shoulders: () => `DWF_Units_Shoulderpads_${v}`,
        sword: () => `DWF_Weapon_sword_${v}`,
        axe: () => `DWF_Weapon_axe_${v}`,
        hammer: () => `DWF_Weapon_hammer_${v}`,
        staff: () => `DWF_Weapon_staff_${v}`,
        bow: () => "DWF_Weapon_bow",
        shield: () => `DWF_Shield_${v}`,
        spear: () => "DWF_Weapon_spear",
        pick: () => "DWF_Weapon_pick",
        quiver: () => "DWF_Xtra_quiver",
        bag: () => "DWF_Xtra_bag",
      };
      return map[slot]?.() ?? null;
    }
    case "high-elves": {
      const map: Record<string, () => string> = {
        head: () => `ELF_Units_Head_${v}`,
        body: () => `ELF_Units_Body_${v}`,
        arms: () => `ELF_Units_Arms_${v}`,
        legs: () => `ELF_Units_Legs_${v}`,
        shoulders: () => `ELF_Units_Shoulderpads_${v}`,
        sword: () => `ELF_weapon_sword_${v}`,
        axe: () => `ELF_weapon_axe_${v}`,
        hammer: () => `ELF_weapon_hammer_${v}`,
        staff: () => `ELF_weapon_staff_${v}`,
        bow: () => "ELF_weapon_bow",
        shield: () => `ELF_shield_${v}`,
        spear: () => "ELF_weapon_spear",
        pick: () => "ELF_weapon_pick",
        quiver: () => "ELF_Xtra_quiver",
        bag: () => "ELF_Xtra_bag",
      };
      return map[slot]?.() ?? null;
    }
    case "orcs": {
      const map: Record<string, () => string> = {
        head: () => `ORC_Units_Head_${v}`,
        body: () => `ORC_Units_Body_${v}`,
        arms: () => `ORC_Units_Arms_${v}`,
        legs: () => `ORC_Units_Legs_${v}`,
        shoulders: () => `ORC_Units_Shoulderpads_${v}`,
        sword: () => `ORC_weapon_sword_${v}`,
        axe: () => `ORC_weapon_Axe_${v}`,
        hammer: () => `ORC_weapon_hammer_${v}`,
        staff: () => `ORC_weapon_staff_${v}`,
        bow: () => "ORC_weapon_Bow",
        shield: () => `ORC_Shield_${v}`,
        spear: () => "ORC_weapon_spear",
        pick: () => "ORC_weapon_pick",
        quiver: () => "ORC_Xtra_quiver",
        bag: () => "ORC_Xtra_bag",
      };
      return map[slot]?.() ?? null;
    }
    case "undead": {
      const map: Record<string, () => string> = {
        head: () => `UD_Units_head_${v.toLowerCase()}`,
        body: () => `UD_Units_body_${v}`,
        arms: () => `UD_Units_arms_${v}`,
        legs: () => `UD_Units_legs_${v}`,
        shoulders: () => `UD_Units_shoulderpads_${v}`,
        sword: () => `UD_weapon_Sword_${v}`,
        axe: () => `UD_weapon_Axe_${v}`,
        hammer: () => `UD_weapon_hammer_${v}`,
        staff: () => `UD_weapon_staff_${v}`,
        bow: () => "UD_weapon_Bow",
        shield: () => `UD_Shield_${v}`,
        spear: () => "UD_weapon_spear",
        pick: () => "UD_weapon_pick",
        quiver: () => "UD_Xtra_Quiver",
        bag: () => "UD_Xtra_bag",
      };
      return map[slot]?.() ?? null;
    }
    case "western-kingdoms": {
      const map: Record<string, () => string> = {
        head: () => `WK_Units_head_${v.toLowerCase()}`,
        body: () => `WK_Units_Body_${v}`,
        arms: () => `WK_Units_Arms_${v}`,
        legs: () => `WK_Units_Legs_${v}`,
        shoulders: () => `WK_Units_shoulderpads_${v}`,
        sword: () => `WK_weapon_sword_${v}`,
        axe: () => `WK_weapon_axe_${v}`,
        hammer: () => `WK_weapon_hammer_${v}`,
        staff: () => `WK_weapon_staff_${v}`,
        bow: () => "WK_weapon_Bow",
        shield: () => `WK_Shield_${v}`,
        spear: () => "WK_weapon_spear",
        pick: () => "WK_weapon_pick",
        quiver: () => "WK_Xtra_quiver",
        bag: () => "WK_Xtra_bag",
      };
      return map[slot]?.() ?? null;
    }
  }
}

/** model3d → exact mesh names for applyGearPreset. Falls back to unarmed preset. */
export function model3dToVisibleMeshes(race: RaceId, model3d: Partial<Model3DField> | null | undefined): string[] {
  const unarmed = getPreset(race, "unarmed").visibleMeshes;
  if (!model3d) return unarmed;

  const armor = model3d.equippedMeshes ?? {};
  const weapons = model3d.weaponSlots ?? {};
  const names: string[] = [];

  for (const [slot, variant] of Object.entries(armor)) {
    const name = meshNameForSlot(race, slot, variant);
    if (name) names.push(name);
  }
  for (const [slot, variant] of Object.entries(weapons)) {
    const name = meshNameForSlot(race, slot, variant);
    if (name) names.push(name);
  }

  return names.length > 0 ? names : unarmed;
}

/** Panel gear → API equipment record + model3d. */
export function gearToTruth(
  race: RaceId,
  gear: GearState,
): { equipment: Record<string, string | null>; model3d: Model3DField } {
  const equipment: Record<string, string | null> = {
    Head: null,
    Chest: null,
    Hands: null,
    Legs: null,
    Feet: null,
    Shoulder: null,
    Back: null,
    MainHand: null,
    OffHand: null,
    Accessory1: null,
    Accessory2: null,
  };

  const hasEquipped = Object.values(gear.equipped).some(Boolean);
  const equippedMeshes: Record<string, string> = { ...UNARMED_ARMOR[race] };
  const weaponSlots: Record<string, string> = {};

  if (!hasEquipped) {
    return { equipment, model3d: unarmedModel3d(race) };
  }

  for (const [slot, item] of Object.entries(gear.equipped)) {
    if (!item) continue;
    const apiSlot = PANEL_TO_API[slot as EquipSlotId];
    if (apiSlot) equipment[apiSlot] = item.id;

    const mesh = grudaItemToMesh(item.id);
    if (!mesh) continue;
    if (mesh.isWeapon) weaponSlots[mesh.meshSlot] = mesh.variant;
    else equippedMeshes[mesh.meshSlot] = mesh.variant;
  }

  return {
    equipment,
    model3d: defaultModel3d(race, { equippedMeshes, weaponSlots }),
  };
}

/** API equipment + model3d → panel gear state. */
export function truthToGear(
  equipment: Record<string, string | null | undefined> | null | undefined,
  inventory: Array<{ itemId: string; quantity: number; tier?: number }> | null | undefined,
): GearState {
  const equipped: GearState["equipped"] = {};
  const bag: InvItem[] = [];

  if (equipment) {
    for (const [apiSlot, itemId] of Object.entries(equipment)) {
      if (!itemId) continue;
      const panelSlot = API_TO_PANEL[apiSlot];
      if (!panelSlot) continue;
      const mesh = grudaItemToMesh(itemId);
      equipped[panelSlot] = {
        id: itemId,
        name: itemId.replace(/_/g, " "),
        path: "",
        rarity: "common",
        slot: panelSlot,
        invKind: "gear",
        qty: 1,
      };
      void mesh;
    }
  }

  if (inventory) {
    for (const row of inventory) {
      const mesh = grudaItemToMesh(row.itemId);
      const slot: EquipSlotId =
        mesh && !mesh.isWeapon
          ? (mesh.meshSlot === "head"
              ? "helm"
              : mesh.meshSlot === "body"
                ? "chest"
                : mesh.meshSlot === "arms"
                  ? "hands"
                  : mesh.meshSlot === "legs"
                    ? "legs"
                    : mesh.meshSlot === "shoulders"
                      ? "shoulder"
                      : "relic")
          : mesh?.isWeapon
            ? mesh.meshSlot === "shield"
              ? "offhand"
              : "mainhand"
            : "mainhand";
      bag.push({
        id: row.itemId,
        name: row.itemId.replace(/_/g, " "),
        path: "",
        rarity: "common",
        slot,
        invKind: "gear",
        qty: row.quantity ?? 1,
      });
    }
  }

  return { equipped, bag, bagExpansions: [null, null, null, null] };
}

export function parseModel3d(
  race: RaceId,
  stored: Partial<Model3DField> | null | undefined,
  equipment?: Record<string, string | null | undefined> | null,
): Model3DField {
  const hasMeshes = stored?.equippedMeshes && Object.keys(stored.equippedMeshes).length > 0;
  const hasWeapons = stored?.weaponSlots && Object.keys(stored.weaponSlots).length > 0;
  if (hasMeshes || hasWeapons) {
    return { ...defaultModel3d(race), ...stored };
  }
  if (equipment && Object.values(equipment).some(Boolean)) {
    const { model3d } = gearToTruth(race, truthToGear(equipment, []));
    return { ...defaultModel3d(race), ...stored, ...model3d };
  }
  return defaultModel3d(race, stored ?? undefined);
}