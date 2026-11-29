import { ANIM_BY_KEY } from "./animations";
import { API_WEAPON_TREE_BY_ID, type ApiWeaponId } from "./apiWeaponMatrix";
import { applyWeaponSkillPlacement } from "./weaponSkillPlacements";
import { locoProfileForApiWeapon } from "./apiWeaponLoco";
import {
  CAST_FOLLOW_BY_SKILL,
  bakedPathForKey,
  skillBlendFor,
  skillCastExtendFor,
} from "./animDefaults";
import { placementFollowAnimKeyFor } from "./weaponSkillPlacements";
import {
  WEAPON_SKILL_TREE_BY_TYPE,
  weaponSkillDamage,
  weaponSkillDamageType,
  type WeaponSkillNode,
} from "./weaponSkills";
import type { WeaponType } from "./index";
import type { AnimPackId } from "./animDefaults";

// ── World skill derivation ────────────────────────────────────────────────────
//
// The /world animator binds the equipped weapon's skills to hotkeys and HUD
// buttons. Primary source = the 16×6 API weapon matrix (live feed skill names +
// authored anim/VFX bindings). Fallback = loadout `animPack` → legacy local trees.
// Only nodes whose `animKey` resolves to a catalog `baked` path are playable.
// Capped at the 6 hotkey slots (Digit1..6 / skill_1..skill_6).

export const SKILL_HOTBAR_SLOTS = 6;

export interface WorldSkill {
  id: string;
  label: string;
  /** ObjectStore-relative icon from the live weaponSkills feed (best source). */
  icon?: string;
  /** Root-relative class skill icon (`/assets/skills/…`) from game-content. */
  iconPath?: string;
  animKey: string;
  /** Baked clip path (no `.json`) to play on the live character. */
  baked: string;
  description: string;
  cooldown?: number;
  damage: number;
  damageType: "physical" | "magical";
  cost?: { mana?: number; stamina?: number };
  effects: string[];
  cast?: { extend: number; follow?: string };
  blend: number;
  hotbarSlot?: number;
  slotKind?: "primary" | "secondary" | "ability" | "ultimate";
}

export const DODGE_KEY_CODE = "KeyC";
export const DODGE_KEY_LABEL = "C";
export const STOP_KEY_CODE = "KeyX";
export const STOP_KEY_LABEL = "X";

const PACK_WEAPON: Record<AnimPackId, WeaponType | "unarmed"> = {
  sword_shield: "sword",
  longbow: "bow",
  magic: "staff",
  rifle: "other",
  pistol: "other",
  "2h_melee": "sword",
  unarmed: "unarmed",
};

const UNARMED_BASE_DAMAGE = 14;
const UNARMED_SKILLS: WeaponSkillNode[] = [
  {
    id: "unarmed.jab",
    label: "Jab",
    rank: 1,
    animKey: "unarmed_punch",
    effects: ["fx.warrior.cleave"],
    cooldown: 0,
    power: 1.15,
    cost: { stamina: 8 },
    description: "Quick straight punch.",
  },
  {
    id: "unarmed.hook",
    label: "Hook",
    rank: 1,
    animKey: "unarmed_hook",
    effects: ["fx.warrior.cleave"],
    cooldown: 0,
    power: 1.1,
    cost: { stamina: 7 },
    description: "Heavy hook from the hip.",
  },
  {
    id: "unarmed.spin",
    label: "Spin Kick",
    rank: 2,
    animKey: "unarmed_spin",
    effects: ["fx.warrior.cleave"],
    cooldown: 6,
    power: 1.35,
    cost: { stamina: 14 },
    description: "Wide spinning strike.",
  },
  {
    id: "unarmed.channel",
    label: "Focus",
    rank: 2,
    animKey: "magic_cast_2h",
    effects: ["fx.mage.arcane"],
    cooldown: 12,
    power: 1.6,
    cost: { mana: 22 },
    damageType: "magical",
    description: "Channel energy over your stance.",
  },
  {
    id: "unarmed.leap",
    label: "Leap Strike",
    rank: 3,
    animKey: "run_jump_attack",
    effects: ["fx.warrior.cleave"],
    cooldown: 16,
    power: 1.8,
    cost: { stamina: 28 },
    description: "Running jump attack.",
  },
];

function castForNode(node: WeaponSkillNode): WorldSkill["cast"] | undefined {
  const extend = skillCastExtendFor(node.id);
  const followKey =
    placementFollowAnimKeyFor(node.id) ?? CAST_FOLLOW_BY_SKILL[node.id];
  const follow =
    typeof followKey === "string"
      ? bakedPathForKey(followKey) ?? followKey
      : followKey;
  if (extend <= 1 && !follow) return undefined;
  return { extend: extend > 1 ? extend : 1, follow };
}

interface SkillSource {
  node: WeaponSkillNode;
  baseDamage: number;
}

function nodesToWorldSkills(sources: SkillSource[]): WorldSkill[] {
  const out: WorldSkill[] = [];
  for (const { node, baseDamage } of sources) {
    if (!node.animKey) continue;
    const def = ANIM_BY_KEY[node.animKey];
    if (!def?.baked) continue;
    out.push({
      id: node.id,
      label: node.label,
      animKey: node.animKey,
      baked: def.baked,
      description: node.description,
      cooldown: node.cooldown,
      damage: weaponSkillDamage(baseDamage, node),
      damageType: weaponSkillDamageType(node),
      cost: node.cost,
      effects: node.effects,
      cast: castForNode(node),
      blend: skillBlendFor(node.id, node.animKey),
      hotbarSlot: node.hotbarSlot,
      slotKind: node.slotKind,
    });
    if (out.length >= SKILL_HOTBAR_SLOTS) break;
  }
  return out;
}

export function skillsForApiWeapon(apiId: string | null | undefined): WorldSkill[] {
  if (!apiId) return [];
  const tree = API_WEAPON_TREE_BY_ID[apiId.toUpperCase() as ApiWeaponId];
  if (!tree) return [];
  return nodesToWorldSkills(
    tree.nodes
      .map((node) => applyWeaponSkillPlacement(node))
      .map((node) => ({ node, baseDamage: tree.baseDamage })),
  );
}

export function animPackForApiWeapon(
  apiId: string | null | undefined,
  fallback: AnimPackId = "unarmed",
): AnimPackId {
  return locoProfileForApiWeapon(apiId, fallback).omniPack;
}

export function skillsForEquipped(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
): WorldSkill[] {
  if (apiWeaponId) {
    const id = apiWeaponId.toUpperCase() as ApiWeaponId;
    if (id in API_WEAPON_TREE_BY_ID) {
      return skillsForApiWeapon(id);
    }
  }
  return skillsForPack(pack);
}

export function skillsForPack(pack: AnimPackId): WorldSkill[] {
  const weapon = PACK_WEAPON[pack];
  let sources: SkillSource[] = [];

  if (weapon === "unarmed") {
    sources = UNARMED_SKILLS.map((node) => ({
      node,
      baseDamage: UNARMED_BASE_DAMAGE,
    }));
  } else {
    const tree = WEAPON_SKILL_TREE_BY_TYPE[weapon];
    if (tree) sources = tree.nodes.map((node) => ({ node, baseDamage: tree.baseDamage }));
    if (pack === "sword_shield") {
      const shield = WEAPON_SKILL_TREE_BY_TYPE["shield"];
      if (shield) {
        sources = sources.concat(
          shield.nodes.map((node) => ({ node, baseDamage: shield.baseDamage })),
        );
      }
    }
  }

  return nodesToWorldSkills(sources);
}

const ATTACK_COMBO_KEYS: Partial<Record<AnimPackId, string[]>> = {
  sword_shield: ["sword_attack_a", "sword_attack_b", "sword_attack_c", "sword_combo_finisher"],
  longbow: ["bow_shot", "throw_overhand", "bow_shot", "sword_attack_b"],
  magic: ["magic_cast", "magic_cast_2h", "run_jump_attack", "unarmed_spin"],
  unarmed: ["unarmed_punch", "unarmed_hook", "unarmed_spin", "run_jump_attack"],
  "2h_melee": ["sword_attack_a", "sword_attack_c", "spin_low", "sword_combo_finisher"],
  pistol: ["rifle_fire"],
};

const ATTACK_COMBO_BY_API: Partial<Record<ApiWeaponId, string[]>> = {
  SWORD: ["sword_attack_a", "sword_attack_b", "sword_attack_c", "sword_combo_finisher"],
  GREATSWORD: ["sword_attack_c", "sword_combo_finisher", "sword_dash_attack", "run_jump_attack"],
  AXE: ["sword_attack_c", "sword_attack_b", "unarmed_spin", "sword_combo_finisher"],
  GREATAXE: ["sword_attack_c", "unarmed_spin", "sword_combo_finisher", "run_jump_attack"],
  HAMMER: ["sword_attack_c", "sword_combo_finisher", "unarmed_spin", "run_jump_attack"],
  MACE: ["sword_attack_c", "shield_bash", "unarmed_spin", "magic_cast"],
  SPEAR: ["sword_attack_b", "sword_dash_attack", "sword_attack_a", "sword_combo_finisher"],
  DAGGER: ["sword_attack_a", "sword_attack_b", "sword_dash_attack", "sword_combo_finisher"],
  SHIELD: ["shield_bash", "sword_block", "sword_attack_a", "sword_dash_attack"],
  BOW: ["bow_shot", "throw_overhand", "bow_shot", "sword_attack_b"],
  CROSSBOW: ["bow_shot", "throw_overhand", "bow_shot", "sword_attack_b"],
  GUN: ["rifle_fire", "rifle_fire_2", "rifle_reload", "rifle_melee"],
  STAFF: ["magic_cast", "magic_cast_2h", "run_jump_attack", "unarmed_spin"],
  WAND: ["magic_cast", "magic_cast_2h", "unarmed_spin", "run_jump_attack"],
  TOME: ["magic_cast", "magic_cast_2h", "magic_cast", "run_jump_attack"],
  SCYTHE: ["sword_attack_c", "sword_combo_finisher", "sword_dash_attack", "run_jump_attack"],
};

function keysToBakedPaths(keys: string[] | undefined): string[] {
  if (!keys) return [];
  const out: string[] = [];
  for (const k of keys) {
    const baked = ANIM_BY_KEY[k]?.baked;
    if (typeof baked === "string") out.push(baked);
  }
  return out;
}

export function attackComboFor(pack: AnimPackId): string[] {
  return keysToBakedPaths(ATTACK_COMBO_KEYS[pack]);
}

export function attackComboForWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPackId,
): string[] {
  if (apiWeaponId) {
    const api = keysToBakedPaths(
      ATTACK_COMBO_BY_API[apiWeaponId.toUpperCase() as ApiWeaponId],
    );
    if (api.length > 0) return api;
  }
  return attackComboFor(pack);
}