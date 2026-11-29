/**
 * Class identity items — hip / sheath / back / hands.
 * First belt item is the class item. Tomes split from Documents/book_set.glb.
 */
import type { ClassId } from "./classes";

export type ClassItemKind = "hands_fx" | "satchel" | "tome";

export type ClassItemSlot = "hip" | "back" | "hands";

export interface TomePartIds {
  tome: string;
  ring1: string;
  ring2: string;
}

export interface ClassItemDef {
  classId: ClassId;
  id: string;
  name: string;
  kind: ClassItemKind;
  slot: ClassItemSlot;
  /** Toon kit bones (first hit wins). */
  bones: string[];
  iconPath: string;
  skillHint: string;
  /** book_set node names */
  tomeVariant?: "arcanist" | "blacksmith" | "knight" | "warlock";
  hands?: { scale: number; tint: string; label: string };
}

/** Four tomes in book_set.glb — mesh + two spell rings each. */
export const BOOK_SET_TOMES: Record<string, TomePartIds> = {
  knight: { tome: "KnightTome", ring1: "KnightSpell", ring2: "KnightSpell.001" },
  warlock: { tome: "WarlockTome", ring1: "WarlockSpell", ring2: "WarlockSpell.001" },
  arcanist: { tome: "ArcanistTome", ring1: "ArcanistSpell", ring2: "ArcanistSpell.001" },
  blacksmith: { tome: "BlacksmithTome", ring1: "BlacksmithSpell", ring2: "BlacksmithSpell.001" },
};

export const HIP_BONES = [
  "Bone_bag",
  "Bip001 Pelvis",
  "Bip001_Pelvis",
  "mixamorigHips",
  "Hips",
];

export const BACK_BONES = [
  "Bone_bag",
  "Bip001 Spine1",
  "Bip001_Spine1",
  "Bip001 Spine",
  "mixamorigSpine2",
];

export const HAND_BONES = [
  "R_hand_container",
  "L_hand_container",
  "Bip001 R Hand",
  "Bip001 L Hand",
  "Bip001_R_Hand",
  "Bip001_L_Hand",
];

/** Hip leash for flying tomes (meters). */
export const TOME_HIP_LEASH_M = 1;

export const CLASS_ITEMS: Record<ClassId, ClassItemDef> = {
  warrior: {
    classId: "warrior",
    id: "class_warrior_hot_hands",
    name: "Hot Hands",
    kind: "hands_fx",
    slot: "hands",
    bones: HAND_BONES,
    iconPath: "/icons/skills_rpg/skill_dual_wield.png",
    skillHint: "w_dual_wield",
    hands: { scale: 1.08, tint: "#ff6a1a", label: "ember" },
  },
  raider: {
    classId: "raider",
    id: "class_raider_storm_hands",
    name: "Storm Hands",
    kind: "hands_fx",
    slot: "hands",
    bones: HAND_BONES,
    iconPath: "/icons/pack/weapons/sword_41.png",
    skillHint: "great_weapon",
    hands: { scale: 1.1, tint: "#7ec8ff", label: "electric" },
  },
  ranger: {
    classId: "ranger",
    id: "class_ranger_satchel",
    name: "Scout Satchel",
    kind: "satchel",
    slot: "hip",
    bones: HIP_BONES,
    iconPath: "/icons/skills_rpg/skill_quick_strike.png",
    skillHint: "nimble_fingers",
  },
  thief: {
    classId: "thief",
    id: "class_thief_satchel",
    name: "Shade Satchel",
    kind: "satchel",
    slot: "hip",
    bones: HIP_BONES,
    iconPath: "/icons/pack/weapons/dagger_11.png",
    skillHint: "twin_blades",
  },
  mage: {
    classId: "mage",
    id: "class_mage_arcanist_tome",
    name: "Arcanist Tome",
    kind: "tome",
    slot: "hip",
    bones: HIP_BONES,
    iconPath: "/icons/pack/weapons/staff_31.png",
    skillHint: "wand",
    tomeVariant: "arcanist",
  },
  priest: {
    classId: "priest",
    id: "class_priest_knight_tome",
    name: "Knight Tome",
    kind: "tome",
    slot: "hip",
    bones: HIP_BONES,
    iconPath: "/icons/pack/weapons/book_02.png",
    skillHint: "holy_tome",
    tomeVariant: "knight",
  },
  worge: {
    classId: "worge",
    id: "class_worge_warlock_tome",
    name: "Warlock Tome",
    kind: "tome",
    slot: "hip",
    bones: HIP_BONES,
    iconPath: "/icons/pack/weapons/book_01.png",
    skillHint: "grimoire",
    tomeVariant: "warlock",
  },
  verduror: {
    classId: "verduror",
    id: "class_verduror_blacksmith_tome",
    name: "Blacksmith Tome",
    kind: "tome",
    slot: "hip",
    bones: HIP_BONES,
    iconPath: "/icons/pack/weapons/staff_21.png",
    skillHint: "verdant_staff",
    tomeVariant: "blacksmith",
  },
};

export function classItemFor(classId: ClassId | null | undefined): ClassItemDef | null {
  if (!classId) return null;
  return CLASS_ITEMS[classId] ?? null;
}
