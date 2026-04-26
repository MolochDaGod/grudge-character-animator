export interface MeshEntry {
  id: string;
  label: string;
}

export interface MeshCategory {
  label: string;
  color: string;
  radio?: boolean;
  meshes: MeshEntry[];
}

export interface GearPreset {
  id: string;
  label: string;
  description: string;
  color: string;
  animPack: string;
  visibleMeshes: string[];
}

export const BRB_MESH_CATALOG: MeshCategory[] = [
  {
    label: "Head / Helm",
    color: "#f59e0b",
    radio: true,
    meshes: [
      { id: "BRB_head_A", label: "Bare" },
      { id: "BRB_head_B", label: "Horned Helm" },
      { id: "BRB_head_C", label: "Skull Cap" },
      { id: "BRB_head_D", label: "Open Face Helm" },
      { id: "BRB_head_E", label: "Plate Visor" },
      { id: "BRB_head_F", label: "Full Helm" },
      { id: "BRB_head_G", label: "Winged Helm" },
      { id: "BRB_head_H", label: "Barbute" },
      { id: "BRB_head_I", label: "Great Helm" },
      { id: "BRB_head_J", label: "Crown" },
    ],
  },
  {
    label: "Body / Chest",
    color: "#3b82f6",
    radio: true,
    meshes: [
      { id: "BRB_body_A", label: "Cloth Robe" },
      { id: "BRB_body_B", label: "Leather" },
      { id: "BRB_body_C", label: "Chainmail" },
      { id: "BRB_body_D", label: "Light Plate" },
      { id: "BRB_body_E", label: "Mid Plate" },
      { id: "BRB_body_F", label: "Heavy Plate" },
      { id: "BRB_body_G", label: "Warlord" },
      { id: "BRB_body_H", label: "Titan" },
    ],
  },
  {
    label: "Arms",
    color: "#10b981",
    radio: true,
    meshes: [
      { id: "BRB_arms_A", label: "Bare" },
      { id: "BRB_arms_B", label: "Bracers" },
      { id: "BRB_arms_C", label: "Plate Gauntlets" },
    ],
  },
  {
    label: "Legs",
    color: "#10b981",
    radio: true,
    meshes: [
      { id: "BRB_legs_A", label: "Cloth" },
      { id: "BRB_legs_B", label: "Leather" },
      { id: "BRB_legs_C", label: "Plate Greaves" },
    ],
  },
  {
    label: "Shoulders",
    color: "#10b981",
    radio: true,
    meshes: [
      { id: "BRB_shoulderpads_A", label: "Light Pads" },
      { id: "BRB_shoulderpads_B", label: "Medium Pads" },
      { id: "BRB_shoulderpads_C", label: "Heavy Pads" },
    ],
  },
  {
    label: "Shields",
    color: "#8b5cf6",
    meshes: [
      { id: "BRB_Shield_A", label: "Round Shield" },
      { id: "BRB_Shield_B", label: "Kite Shield" },
      { id: "BRB_Shield_C", label: "Tower Shield" },
      { id: "BRB_Shield_D", label: "Buckler" },
    ],
  },
  {
    label: "Weapons",
    color: "#ef4444",
    meshes: [
      { id: "BRB_weapon_axe_A",    label: "Hand Axe" },
      { id: "BRB_weapon_axe_B",    label: "War Axe" },
      { id: "BRB_weapon_axe_C",    label: "Great Axe (2H)" },
      { id: "BRB_weapon_sword_A",  label: "Short Sword" },
      { id: "BRB_weapon_sword_B",  label: "Long Sword" },
      { id: "BRB_weapon_hammer_A", label: "Mace" },
      { id: "BRB_weapon_hammer_B", label: "War Hammer" },
      { id: "BRB_weapon_staff_A",  label: "Light Staff" },
      { id: "BRB_weapon_staff_B",  label: "Orb Staff" },
      { id: "BRB_weapon_staff_C",  label: "Gnarled Staff (2H)" },
      { id: "BRB_weapon_Bow",      label: "Bow" },
      { id: "BRB_weapon_spear",    label: "Spear (2H)" },
      { id: "BRB_weapon_Dagger",   label: "Dagger" },
    ],
  },
  {
    label: "Extras",
    color: "#6b7280",
    meshes: [
      { id: "BRB_Xtra_bag",    label: "Bag / Satchel" },
      { id: "BRB_Xtra_quiver", label: "Quiver" },
      { id: "BRB_Xtra_wood",   label: "Wood Prop" },
    ],
  },
];

export const BRB_GEAR_PRESETS: GearPreset[] = [
  {
    id: "mage",
    label: "Mage",
    description: "Cloth & Staff",
    color: "#7c3aed",
    animPack: "magic",
    visibleMeshes: [
      "BRB_head_A",
      "BRB_body_A",
      "BRB_arms_A",
      "BRB_legs_A",
      "BRB_weapon_staff_C",
    ],
  },
  {
    id: "knight",
    label: "Knight",
    description: "Full Plate & Sword",
    color: "#1d4ed8",
    animPack: "sword_shield",
    visibleMeshes: [
      "BRB_head_F",
      "BRB_body_F",
      "BRB_arms_C",
      "BRB_legs_C",
      "BRB_shoulderpads_C",
      "BRB_weapon_sword_B",
      "BRB_Shield_B",
    ],
  },
  {
    id: "ranger",
    label: "Ranger",
    description: "Leather & Bow",
    color: "#15803d",
    animPack: "longbow",
    visibleMeshes: [
      "BRB_head_C",
      "BRB_body_B",
      "BRB_arms_B",
      "BRB_legs_B",
      "BRB_shoulderpads_A",
      "BRB_weapon_Bow",
      "BRB_Xtra_quiver",
    ],
  },
  {
    id: "warrior",
    label: "Warrior",
    description: "Leather & Great Axe (2H)",
    color: "#c2410c",
    animPack: "sword_shield",
    visibleMeshes: [
      "BRB_head_B",
      "BRB_body_C",
      "BRB_arms_B",
      "BRB_legs_B",
      "BRB_shoulderpads_B",
      "BRB_weapon_axe_C",
    ],
  },
];

export const RACE_MESH_CATALOG: Record<string, MeshCategory[]> = {
  barbarians: BRB_MESH_CATALOG,
};

export const RACE_GEAR_PRESETS: Record<string, GearPreset[]> = {
  barbarians: BRB_GEAR_PRESETS,
};
