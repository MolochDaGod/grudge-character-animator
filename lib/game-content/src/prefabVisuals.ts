// ── Canonical hero mesh sets (grudge-heros.puter.site) ────────────────────────
//
// Per-prefab visibleMeshes + animPack overrides. Built from race mesh catalogs;
// gun/crossbow reuse bow mesh until dedicated FBX land. Hoods applied on heads
// where the codex calls for scouts, shades, or forest spirits.

import type { AnimPackId } from "./animDefaults";
import {
  CLASS_GEAR_TINT,
  MAGE_SCHOOL_TINT,
  RACE_SKIN_TINT,
  prefabLoadout,
  type GearTintSlot,
} from "./prefabLoadouts";
import type { ClassId } from "./classes";

export interface PrefabVisual {
  visibleMeshes: string[];
  animPack: AnimPackId;
  /** Hex multiply on race texture (see RACE_SKIN_TINT). */
  skinTint: string;
  /** Helm / cloak-robe / mage staff — atlas multiply, same meshes. */
  pieceTint?: Partial<Record<GearTintSlot, string>>;
}

/** Per-prefab canonical mesh loadout — keyed by stable prefab slug id. */
export const PREFAB_VISUAL_BY_ID: Record<string, PrefabVisual> = {
  // ── Human ───────────────────────────────────────────────────────────────────
  "sir-aldric-valorheart": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.human,
    visibleMeshes: [
      "WK_Units_head_F", "WK_Units_Body_E", "WK_Units_Arms_D", "WK_Units_Legs_C",
      "WK_Units_shoulderpads_B", "WK_weapon_sword_B", "WK_Shield_B",
    ],
  },
  "gareth-moonshadow": {
    animPack: "unarmed",
    skinTint: RACE_SKIN_TINT.human,
    visibleMeshes: [
      "WK_Units_head_C", "WK_Units_Body_B", "WK_Units_Arms_B", "WK_Units_Legs_B",
      "WK_weapon_sword_A", "WK_weapon_staff_B",
    ],
  },
  "archmage-elara-brightspire": {
    animPack: "magic",
    skinTint: RACE_SKIN_TINT.human,
    visibleMeshes: [
      "WK_Units_head_B", "WK_Units_Body_A", "WK_Units_Arms_A", "WK_Units_Legs_A",
      "WK_weapon_staff_C",
    ],
  },
  "kael-shadowblade": {
    animPack: "longbow",
    skinTint: RACE_SKIN_TINT.human,
    visibleMeshes: [
      "WK_Units_head_C", "WK_Units_Body_B", "WK_Units_Arms_B", "WK_Units_Legs_B",
      "WK_weapon_Bow", "WK_Xtra_quiver",
    ],
  },

  // ── Barbarian ───────────────────────────────────────────────────────────────
  "ulfgar-bonecrusher": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.barbarian,
    visibleMeshes: [
      "BRB_head_B", "BRB_body_C", "BRB_arms_B", "BRB_legs_B", "BRB_shoulderpads_B",
      "BRB_weapon_hammer_B",
    ],
  },
  "hrothgar-fangborn": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.barbarian,
    visibleMeshes: [
      "BRB_head_A", "BRB_body_B", "BRB_arms_B", "BRB_legs_B",
      "BRB_weapon_axe_A", "BRB_weapon_staff_B",
    ],
  },
  "volka-stormborn": {
    animPack: "magic",
    skinTint: RACE_SKIN_TINT.barbarian,
    visibleMeshes: [
      "BRB_head_A", "BRB_body_A", "BRB_arms_A", "BRB_legs_A", "BRB_weapon_staff_C",
    ],
  },
  "syala-windrider": {
    // Rifle stance; race pack has no dedicated gun mesh yet — bow mesh stands in.
    animPack: "rifle",
    skinTint: RACE_SKIN_TINT.barbarian,
    visibleMeshes: [
      "BRB_head_C", "BRB_body_B", "BRB_arms_B", "BRB_legs_B", "BRB_shoulderpads_A",
      "BRB_weapon_Bow",
    ],
  },

  // ── Dwarf ───────────────────────────────────────────────────────────────────
  "thane-ironshield": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.dwarf,
    visibleMeshes: [
      "DWF_Units_Head_F", "DWF_Units_Body_D", "DWF_Units_Arms_C", "DWF_Units_Legs_C",
      "DWF_Units_Shoulderpads_C", "DWF_Weapon_hammer_A", "DWF_Shield_B",
    ],
  },
  "bromm-earthshaker": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.dwarf,
    visibleMeshes: [
      "DWF_Units_Head_G", "DWF_Units_Body_C", "DWF_Units_Arms_B", "DWF_Units_Legs_B",
      "DWF_Units_Shoulderpads_B", "DWF_Weapon_hammer_B", "DWF_Weapon_staff_B",
    ],
  },
  "runa-forgekeeper": {
    animPack: "magic",
    skinTint: RACE_SKIN_TINT.dwarf,
    visibleMeshes: [
      "DWF_Units_Head_A", "DWF_Units_Body_A", "DWF_Units_Arms_A", "DWF_Units_Legs_A",
      "DWF_Weapon_staff_B",
    ],
  },
  "durin-tunnelwatcher": {
    animPack: "longbow",
    skinTint: RACE_SKIN_TINT.dwarf,
    visibleMeshes: [
      "DWF_Units_Head_C", "DWF_Units_Body_B", "DWF_Units_Arms_B", "DWF_Units_Legs_B",
      "DWF_Units_Shoulderpads_A", "DWF_Weapon_bow",
    ],
  },

  // ── Elf ─────────────────────────────────────────────────────────────────────
  "thalion-bladedancer": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.elf,
    visibleMeshes: [
      "ELF_Units_Head_G", "ELF_Units_Body_E", "ELF_Units_Arms_C", "ELF_Units_Legs_C",
      "ELF_Units_Shoulderpads_C", "ELF_weapon_sword_B",
    ],
  },
  "sylara-wildheart": {
    animPack: "unarmed",
    skinTint: RACE_SKIN_TINT.elf,
    visibleMeshes: [
      "ELF_Units_Head_D", "ELF_Units_Body_B", "ELF_Units_Arms_A", "ELF_Units_Legs_A",
      "ELF_weapon_staff_B",
    ],
  },
  "lyra-stormweaver": {
    animPack: "magic",
    skinTint: RACE_SKIN_TINT.elf,
    visibleMeshes: [
      "ELF_Units_Head_B", "ELF_Units_Body_A", "ELF_Units_Arms_A", "ELF_Units_Legs_A",
      "ELF_weapon_staff_C",
    ],
  },
  "aelindra-swiftbow": {
    animPack: "longbow",
    skinTint: RACE_SKIN_TINT.elf,
    visibleMeshes: [
      "ELF_Units_Head_C", "ELF_Units_Body_B", "ELF_Units_Arms_B", "ELF_Units_Legs_B",
      "ELF_Units_Shoulderpads_A", "ELF_weapon_bow", "ELF_Xtra_quiver",
    ],
  },

  // ── Orc ─────────────────────────────────────────────────────────────────────
  "grommash-ironjaw": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.orc,
    visibleMeshes: [
      "ORC_Units_Head_E", "ORC_Units_Body_C", "ORC_Units_Arms_B", "ORC_Units_Legs_B",
      "ORC_Units_Shoulderpads_C", "ORC_weapon_Axe_B",
    ],
  },
  "fenris-bloodfang": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.orc,
    visibleMeshes: [
      "ORC_Units_Head_A", "ORC_Units_Body_B", "ORC_Units_Arms_B", "ORC_Units_Legs_B",
      "ORC_weapon_Axe_A", "ORC_weapon_staff_C",
    ],
  },
  "zuejin-the-hexmaster": {
    animPack: "magic",
    skinTint: RACE_SKIN_TINT.orc,
    visibleMeshes: [
      "ORC_Units_Head_A", "ORC_Units_Body_A", "ORC_Units_Arms_A", "ORC_Units_Legs_A",
      "ORC_weapon_staff_C",
    ],
  },
  "razak-deadeye": {
    // Rifle stance; race pack has no dedicated gun mesh yet — bow mesh stands in.
    animPack: "rifle",
    skinTint: RACE_SKIN_TINT.orc,
    visibleMeshes: [
      "ORC_Units_Head_B", "ORC_Units_Body_B", "ORC_Units_Arms_B", "ORC_Units_Legs_B",
      "ORC_Units_Shoulderpads_A", "ORC_weapon_Bow",
    ],
  },

  // ── Undead ──────────────────────────────────────────────────────────────────
  "lord-malachar": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.undead,
    visibleMeshes: [
      "UD_Units_head_F", "UD_Units_body_F", "UD_Units_arms_D", "UD_Units_legs_D",
      "UD_Units_shoulderpads_C", "UD_weapon_Axe_B",
    ],
  },
  "the-ghoulfather": {
    animPack: "sword_shield",
    skinTint: RACE_SKIN_TINT.undead,
    visibleMeshes: [
      "UD_Units_head_G", "UD_Units_body_D", "UD_Units_arms_C", "UD_Units_legs_C",
      "UD_weapon_Sword_B", "UD_weapon_staff_D",
    ],
  },
  "necromancer-vexis": {
    animPack: "magic",
    skinTint: RACE_SKIN_TINT.undead,
    visibleMeshes: [
      "UD_Units_head_A", "UD_Units_body_G", "UD_Units_arms_B", "UD_Units_legs_B",
      "UD_weapon_staff_A",
    ],
  },
  "shade-whisper": {
    animPack: "longbow",
    skinTint: RACE_SKIN_TINT.undead,
    visibleMeshes: [
      "UD_Units_head_C", "UD_Units_body_B", "UD_Units_arms_B", "UD_Units_legs_B",
      "UD_Units_shoulderpads_A", "UD_weapon_Bow",
    ],
  },

  // Specs share family armour meshes; color is CLASS_GEAR_TINT / school (no remesh).
  "sister-miriel-dawn": { animPack: "magic", skinTint: RACE_SKIN_TINT.human, visibleMeshes: ["WK_Units_head_B", "WK_Units_Body_A", "WK_Units_Arms_A", "WK_Units_Legs_A", "WK_weapon_staff_C"] },
  "brannoc-redmarch": { animPack: "sword_shield", skinTint: RACE_SKIN_TINT.human, visibleMeshes: ["WK_Units_head_F", "WK_Units_Body_E", "WK_Units_Arms_D", "WK_Units_Legs_C", "WK_Units_shoulderpads_B", "WK_weapon_sword_B"] },
  "liss-quickfingers": { animPack: "unarmed", skinTint: RACE_SKIN_TINT.human, visibleMeshes: ["WK_Units_head_C", "WK_Units_Body_B", "WK_Units_Arms_B", "WK_Units_Legs_B", "WK_weapon_sword_A"] },
  "eden-greenward": { animPack: "magic", skinTint: RACE_SKIN_TINT.human, visibleMeshes: ["WK_Units_head_B", "WK_Units_Body_A", "WK_Units_Arms_A", "WK_Units_Legs_A", "WK_weapon_staff_C"] },

  "ylva-skyspeaker": { animPack: "magic", skinTint: RACE_SKIN_TINT.barbarian, visibleMeshes: ["BRB_head_A", "BRB_body_A", "BRB_arms_A", "BRB_legs_A", "BRB_weapon_staff_C"] },
  "karn-skullsplitter": { animPack: "sword_shield", skinTint: RACE_SKIN_TINT.barbarian, visibleMeshes: ["BRB_head_B", "BRB_body_C", "BRB_arms_B", "BRB_legs_B", "BRB_shoulderpads_B", "BRB_weapon_axe_A"] },
  "nera-nightpelt": { animPack: "unarmed", skinTint: RACE_SKIN_TINT.barbarian, visibleMeshes: ["BRB_head_C", "BRB_body_B", "BRB_arms_B", "BRB_legs_B", "BRB_weapon_axe_A"] },
  "thorne-mossblood": { animPack: "magic", skinTint: RACE_SKIN_TINT.barbarian, visibleMeshes: ["BRB_head_A", "BRB_body_A", "BRB_arms_A", "BRB_legs_A", "BRB_weapon_staff_C"] },

  "helga-runewife": { animPack: "magic", skinTint: RACE_SKIN_TINT.dwarf, visibleMeshes: ["DWF_Units_Head_A", "DWF_Units_Body_A", "DWF_Units_Arms_A", "DWF_Units_Legs_A", "DWF_Weapon_staff_B"] },
  "karg-slagfist": { animPack: "sword_shield", skinTint: RACE_SKIN_TINT.dwarf, visibleMeshes: ["DWF_Units_Head_F", "DWF_Units_Body_D", "DWF_Units_Arms_C", "DWF_Units_Legs_C", "DWF_Units_Shoulderpads_C", "DWF_Weapon_axe_C"] },
  "pip-deeppocket": { animPack: "unarmed", skinTint: RACE_SKIN_TINT.dwarf, visibleMeshes: ["DWF_Units_Head_C", "DWF_Units_Body_B", "DWF_Units_Arms_B", "DWF_Units_Legs_B", "DWF_Weapon_axe_C"] },
  "mossbeard-grovetender": { animPack: "magic", skinTint: RACE_SKIN_TINT.dwarf, visibleMeshes: ["DWF_Units_Head_A", "DWF_Units_Body_A", "DWF_Units_Arms_A", "DWF_Units_Legs_A", "DWF_Weapon_staff_B"] },

  "selene-moonwell": { animPack: "magic", skinTint: RACE_SKIN_TINT.elf, visibleMeshes: ["ELF_Units_Head_B", "ELF_Units_Body_A", "ELF_Units_Arms_A", "ELF_Units_Legs_A", "ELF_weapon_staff_C"] },
  "vael-duskreaver": { animPack: "sword_shield", skinTint: RACE_SKIN_TINT.elf, visibleMeshes: ["ELF_Units_Head_G", "ELF_Units_Body_E", "ELF_Units_Arms_C", "ELF_Units_Legs_C", "ELF_Units_Shoulderpads_C", "ELF_weapon_sword_B"] },
  "nym-quietstep": { animPack: "unarmed", skinTint: RACE_SKIN_TINT.elf, visibleMeshes: ["ELF_Units_Head_C", "ELF_Units_Body_B", "ELF_Units_Arms_B", "ELF_Units_Legs_B", "ELF_weapon_sword_B"] },
  "fael-rootbinder": { animPack: "magic", skinTint: RACE_SKIN_TINT.elf, visibleMeshes: ["ELF_Units_Head_B", "ELF_Units_Body_A", "ELF_Units_Arms_A", "ELF_Units_Legs_A", "ELF_weapon_staff_C"] },

  "grogha-bonechant": { animPack: "magic", skinTint: RACE_SKIN_TINT.orc, visibleMeshes: ["ORC_Units_Head_A", "ORC_Units_Body_A", "ORC_Units_Arms_A", "ORC_Units_Legs_A", "ORC_weapon_staff_C"] },
  "uruk-ashreaver": { animPack: "sword_shield", skinTint: RACE_SKIN_TINT.orc, visibleMeshes: ["ORC_Units_Head_E", "ORC_Units_Body_C", "ORC_Units_Arms_B", "ORC_Units_Legs_B", "ORC_Units_Shoulderpads_C", "ORC_weapon_Axe_B"] },
  "skrit-shadowfang": { animPack: "unarmed", skinTint: RACE_SKIN_TINT.orc, visibleMeshes: ["ORC_Units_Head_B", "ORC_Units_Body_B", "ORC_Units_Arms_B", "ORC_Units_Legs_B", "ORC_weapon_Axe_B"] },
  "mog-wildgrowth": { animPack: "magic", skinTint: RACE_SKIN_TINT.orc, visibleMeshes: ["ORC_Units_Head_A", "ORC_Units_Body_A", "ORC_Units_Arms_A", "ORC_Units_Legs_A", "ORC_weapon_staff_C"] },

  "brother-ashen": { animPack: "magic", skinTint: RACE_SKIN_TINT.undead, visibleMeshes: ["UD_Units_head_A", "UD_Units_body_G", "UD_Units_arms_B", "UD_Units_legs_B", "UD_weapon_staff_A"] },
  "gallow-graveaxe": { animPack: "sword_shield", skinTint: RACE_SKIN_TINT.undead, visibleMeshes: ["UD_Units_head_G", "UD_Units_body_D", "UD_Units_arms_C", "UD_Units_legs_C", "UD_weapon_Sword_B"] },
  "wisp-pickpocket": { animPack: "unarmed", skinTint: RACE_SKIN_TINT.undead, visibleMeshes: ["UD_Units_head_C", "UD_Units_body_B", "UD_Units_arms_B", "UD_Units_legs_B", "UD_weapon_Sword_B"] },
  "blight-garden": { animPack: "magic", skinTint: RACE_SKIN_TINT.undead, visibleMeshes: ["UD_Units_head_A", "UD_Units_body_G", "UD_Units_arms_B", "UD_Units_legs_B", "UD_weapon_staff_A"] },
};

export function prefabVisual(p: { id: string; classId?: string; mageSchool?: string; tomeSchool?: string }): PrefabVisual {
  const hit = PREFAB_VISUAL_BY_ID[p.id];
  if (!hit) {
    throw new Error(`missing canonical visual for prefab "${p.id}"`);
  }
  const lo = prefabLoadout(p);
  const classId = (p.classId ?? "") as ClassId;
  const classTint = CLASS_GEAR_TINT[classId] ?? {};
  const school = (p.mageSchool || p.tomeSchool || lo.mageSchool || lo.tomeSchool) as
    | keyof typeof MAGE_SCHOOL_TINT
    | undefined;
  const schoolHex = school ? MAGE_SCHOOL_TINT[school] : undefined;
  const pieceTint: Partial<Record<GearTintSlot, string>> = {
    ...classTint,
    // School colour is a weapon accent only; it never recolours the robe/body.
    ...(schoolHex ? { staff: schoolHex } : {}),
    ...hit.pieceTint,
  };
  return { ...hit, animPack: lo.animPack, pieceTint };
}