/**
 * Realistic Minecraft armor multipack — voxel era equipment SSOT.
 *
 * Source: D:\Games\Models\realistic_minecraft_armor.glb (Sketchfab Fin_Armor.fbx)
 * Production: isolate named set groups — NEVER place whole multipack as one mesh.
 *
 * CDN target: assets.grudge-studio.com/models/voxel/armor/*
 * Local public: /assets/voxel/armor/*
 *
 * Best practices:
 *  - Multipack isolation by node name (Gold / Iron / Leather_1 / Leather_2 / Magic_*)
 *  - Stand + Font are display props only (not equippable)
 *  - Equip as layered children on voxel/explorer body (helmet/chest/legs/boots when split;
 *    this pack is often full-body mannequin sets — treat each named group as a set skin)
 *  - SI scale: fit set height ~1.8 m relative to voxel player
 *  - Draco/meshopt bake before R2 upload (source ~118 MB)
 */

export const VOXEL_ARMOR_SOURCE = {
  localSource: "D:/Games/Models/realistic_minecraft_armor.glb",
  packId: "realistic_minecraft_armor",
  /** Relative to CDN / public */
  packPath: "/models/voxel/armor/realistic_minecraft_armor.glb",
  publicPath: "/assets/voxel/armor/realistic_minecraft_armor.glb",
  authoring: "Fin_Armor.fbx via Sketchfab",
  notes:
    "Full multipack for extract only. Runtime must clone isolated set groups.",
} as const;

/** Display-only props inside the pack */
export const VOXEL_ARMOR_PROPS = {
  stand: { nodeName: "Stand", meshNames: ["Stand_Woden_Stand_0"] },
  font: { nodeName: "Font", meshNames: ["Font_Font_0"] },
} as const;

export type VoxelArmorSetId =
  | "gold"
  | "iron"
  | "leather_1"
  | "leather_2"
  | "magic_1"
  | "magic_2";

export interface VoxelArmorSetDef {
  id: VoxelArmorSetId;
  label: string;
  /** Root group name in multipack */
  nodeName: string;
  /** Mesh children to isolate */
  meshNames: string[];
  /** Minecraft-style tier for loot / requirements */
  tier: 1 | 2 | 3 | 4 | 5;
  slots: Array<"helmet" | "chest" | "legs" | "boots" | "full_set">;
  /** Per-set production GLB after extract (optional until bake) */
  extractedPath?: string;
  colorHint: string;
}

/**
 * Isolated armor sets from realistic_minecraft_armor.glb GLB node table.
 * Verified by parsing GLB JSON (22 nodes / 11 meshes).
 */
export const VOXEL_ARMOR_SETS: Record<VoxelArmorSetId, VoxelArmorSetDef> = {
  leather_1: {
    id: "leather_1",
    label: "Leather Armor I",
    nodeName: "Leather_1",
    meshNames: ["Leather_1_Leather_1_0"],
    tier: 1,
    slots: ["full_set"],
    extractedPath: "/models/voxel/armor/sets/leather_1.glb",
    colorHint: "#8b5a2b",
  },
  leather_2: {
    id: "leather_2",
    label: "Leather Armor II",
    nodeName: "Leather_2",
    meshNames: ["Leather_2_Leather_2_0"],
    tier: 1,
    slots: ["full_set"],
    extractedPath: "/models/voxel/armor/sets/leather_2.glb",
    colorHint: "#a0673a",
  },
  iron: {
    id: "iron",
    label: "Iron Armor",
    nodeName: "Iron",
    meshNames: ["Iron_Iron_0"],
    tier: 2,
    slots: ["full_set"],
    extractedPath: "/models/voxel/armor/sets/iron.glb",
    colorHint: "#9aa0a6",
  },
  gold: {
    id: "gold",
    label: "Gold Armor",
    nodeName: "Gold",
    meshNames: ["Gold_Gold_0"],
    tier: 3,
    slots: ["full_set"],
    extractedPath: "/models/voxel/armor/sets/gold.glb",
    colorHint: "#d4a017",
  },
  magic_1: {
    id: "magic_1",
    label: "Magic Armor I",
    nodeName: "Magic_1",
    meshNames: ["Magic_1_Magic_1_0"],
    tier: 4,
    slots: ["full_set"],
    extractedPath: "/models/voxel/armor/sets/magic_1.glb",
    colorHint: "#7c3aed",
  },
  magic_2: {
    id: "magic_2",
    label: "Magic Armor II",
    nodeName: "Magic_2",
    meshNames: ["Magic_2_Magic_2_0"],
    tier: 5,
    slots: ["full_set"],
    extractedPath: "/models/voxel/armor/sets/magic_2.glb",
    colorHint: "#4f46e5",
  },
};

export function listVoxelArmorSets(): VoxelArmorSetDef[] {
  return Object.values(VOXEL_ARMOR_SETS);
}

export function getVoxelArmorSet(id: string): VoxelArmorSetDef | null {
  return VOXEL_ARMOR_SETS[id as VoxelArmorSetId] ?? null;
}

/** CDN base for production loaders */
export const VOXEL_ARMOR_CDN =
  "https://assets.grudge-studio.com/models/voxel/armor";

export function voxelArmorSetUrl(set: VoxelArmorSetDef): string {
  if (set.extractedPath) {
    return `https://assets.grudge-studio.com${set.extractedPath}`;
  }
  return `${VOXEL_ARMOR_CDN}/realistic_minecraft_armor.glb#${set.nodeName}`;
}
