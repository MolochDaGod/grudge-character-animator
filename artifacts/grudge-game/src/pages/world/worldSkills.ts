import {
  ANIM_BY_KEY,
  API_WEAPON_TREE_BY_ID,
  locoProfileForApiWeapon,
  CAST_FOLLOW_BY_SKILL,
  WEAPON_SKILL_TREE_BY_TYPE,
  skillBlendFor,
  skillCastExtendFor,
  weaponSkillDamage,
  weaponSkillDamageType,
  type ApiWeaponId,
  type WeaponSkillNode,
  type WeaponType,
} from "@workspace/game-content";
import type { AnimPack } from "@workspace/character-kit";
import { SKILL_SLOT_COUNT } from "@/lib/actionBar";
import {
  offhandModifierKind,
  resolveOffhandCoupling,
  type GearItemRef,
} from "@/lib/grudge-api/offhandCoupling";
import type { FlatWeaponSkill, GrudgeWeaponSkillsDoc } from "@/lib/grudge-api/types";

// ── World skill derivation ────────────────────────────────────────────────────
//
// The /world animator binds the equipped weapon's skills to hotkeys and HUD
// buttons. Primary source = the 16×6 API weapon matrix (live feed skill names +
// authored anim/VFX bindings). Fallback = loadout `animPack` → legacy local trees.
// Only nodes whose `animKey` resolves to a catalog `baked` path are playable.
// Capped at the 6 hotkey slots (Q/E/R/F/G/T).
//
// Each surfaced skill also carries its data-driven combat numbers (damage / type
// / cost / effects) straight from game-content so the action bar can render the
// icon, cost badge, cooldown sweep, and damage tooltip with zero hard-coded UI
// values.

export interface WorldSkill {
  id: string;
  label: string;
  animKey: string;
  /** Baked clip path (no `.json`) to play on the live character. */
  baked: string;
  description: string;
  /** Cooldown seconds (now enforced as an action-bar recast gate). */
  cooldown?: number;
  /** Display damage = round(weapon baseDamage × node power). */
  damage: number;
  /** Physical (defense-mitigated) or magical (resistance-mitigated). */
  damageType: "physical" | "magical";
  /** Resource cost to cast. */
  cost?: { mana?: number; stamina?: number };
  /** Bound VFX effect ids (for the tooltip + the VFX seam). */
  effects: string[];
  /**
   * Optional multi-phase cast timing (ported from the lab's hover-cast). `extend`
   * `> 1` plays the clip as a slowed spell windup; `follow` chains a baked strike
   * clip after it. Absent = a normal instant one-shot. Set for caster packs below.
   */
  cast?: { extend: number; follow?: string };
  /** Default overlay blend (0..1) when no anim-test override is set. */
  blend: number;
  /** Action-bar slot 1..6 (Digit1..6 / skill_1..skill_6). */
  hotbarSlot?: number;
  /** Feed family the skill belongs to (not the hotbar position). */
  slotKind?: "primary" | "secondary" | "ability" | "ultimate";
}

// Non-skill world keys. The six action-bar SKILL slots are NOT defined here any
// more — they bind through the shared keybind source (game-content skill_1..6 +
// bindingsStore overrides), read mode-aware in useWorldInput via lib/actionBar.
// Dodge/Stop stay local since they are world-only verbs with no action-bar slot.
export const DODGE_KEY_CODE = "KeyC";
export const DODGE_KEY_LABEL = "C";
export const STOP_KEY_CODE = "KeyX";
export const STOP_KEY_LABEL = "X";

const PACK_WEAPON: Record<AnimPack, WeaponType | "unarmed"> = {
  sword_shield: "sword",
  longbow: "bow",
  magic: "staff",
  unarmed: "unarmed",
};

// Symbiote unarmed kit — Venom baked clips surfaced for every Bip001 character.
const UNARMED_BASE_DAMAGE = 14;
const UNARMED_SKILLS: WeaponSkillNode[] = [
  {
    id: "venom.lunge",
    label: "Symbiote Lunge",
    rank: 1,
    animKey: "venom_attack_a",
    effects: ["fx.warrior.cleave"],
    cooldown: 0,
    power: 1.15,
    cost: { stamina: 8 },
    description: "Lunge forward with symbiote claws extended.",
  },
  {
    id: "venom.claws",
    label: "Raking Claws",
    rank: 1,
    animKey: "venom_attack_b",
    effects: ["fx.warrior.cleave"],
    cooldown: 0,
    power: 1.1,
    cost: { stamina: 7 },
    description: "Fast double rake with tendril claws.",
  },
  {
    id: "venom.tentacles",
    label: "Tendril Lash",
    rank: 2,
    animKey: "venom_tentacles_a",
    effects: ["fx.warrior.cleave"],
    cooldown: 6,
    power: 1.35,
    cost: { stamina: 14 },
    description: "Whip tendrils in a wide arc.",
  },
  {
    id: "venom.symbiote",
    label: "Symbiote Burst",
    rank: 2,
    animKey: "venom_symbiote",
    effects: ["fx.mage.arcane"],
    cooldown: 12,
    power: 1.6,
    cost: { mana: 22 },
    damageType: "magical",
    description: "Channel a symbiote surge over your stance.",
  },
  {
    id: "venom.shackle",
    label: "Tendril Shackle",
    rank: 2,
    animKey: "venom_shackle",
    effects: ["fx.mage.frost_nova"],
    cooldown: 14,
    power: 1.5,
    cost: { mana: 18 },
    damageType: "magical",
    description: "Root a target with binding symbiote tendrils.",
  },
  {
    id: "venom.flight",
    label: "Symbiote Flight",
    rank: 3,
    animKey: "venom_flight_start",
    effects: ["fx.mage.arcane"],
    cooldown: 16,
    power: 1.8,
    cost: { stamina: 28 },
    description: "Launch into a symbiote hover — windup then flight loop.",
  },
];

function castForNode(node: WeaponSkillNode): WorldSkill["cast"] | undefined {
  const extend = skillCastExtendFor(node.id);
  const follow = CAST_FOLLOW_BY_SKILL[node.id];
  if (extend <= 1 && !follow) return undefined;
  return { extend: extend > 1 ? extend : 1, follow };
}

// A source pairs a skill node with the base damage of its weapon family so the
// shared `weaponSkillDamage` helper can resolve a display number.
interface SkillSource {
  node: WeaponSkillNode;
  baseDamage: number;
}

/** Baked combat anims for coupled off-hand slots 2 & 3 (shield / tome). */
const COUPLED_SLOT_ANIM: Record<"shield" | "tome", readonly [string, string]> = {
  shield: ["sword_block", "shield_bash"],
  tome: ["venom_symbiote", "venom_shackle"],
};

const COUPLED_EFFECTS: Record<"shield" | "tome", string[]> = {
  shield: ["fx.warrior.cleave"],
  tome: ["fx.mage.arcane"],
};

function coupledFeedToWorldSkill(
  feed: FlatWeaponSkill,
  animKey: string,
  baseDamage: number,
  hotbarSlot: number,
  modifier: "shield" | "tome",
): WorldSkill | null {
  const def = ANIM_BY_KEY[animKey];
  if (!def?.baked) return null;
  const damageType = feed.damageType === "physical" ? "physical" : "magical";
  const power =
    feed.damage != null ? Math.max(0.5, +(feed.damage / baseDamage).toFixed(2)) : 1;
  const node: WeaponSkillNode = {
    id: feed.id,
    label: feed.name,
    rank: feed.tier,
    animKey,
    effects: COUPLED_EFFECTS[modifier],
    cooldown: feed.cooldown ?? undefined,
    power,
    cost: damageType === "magical" ? { mana: 12 + hotbarSlot * 4 } : { stamina: 8 + hotbarSlot * 3 },
    damageType,
    description: feed.description,
    hotbarSlot: hotbarSlot as 1 | 2 | 3 | 4 | 5 | 6,
    slotKind: feed.slotType as WeaponSkillNode["slotKind"],
  };
  return {
    id: node.id,
    label: node.label,
    animKey,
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
  };
}

function applyOffhandCouplingToWorldSkills(
  skills: WorldSkill[],
  doc: GrudgeWeaponSkillsDoc | undefined,
  mainApiId: string | null | undefined,
  offhand: GearItemRef,
  blocking: boolean,
): WorldSkill[] {
  if (!blocking) return skills;
  const pair = resolveOffhandCoupling(doc, mainApiId, offhand);
  const kind = offhandModifierKind(offhand);
  if (!pair || !kind) return skills;

  const tree = mainApiId
    ? API_WEAPON_TREE_BY_ID[mainApiId.toUpperCase() as ApiWeaponId]
    : undefined;
  const baseDamage = tree?.baseDamage ?? 18;
  const anims = COUPLED_SLOT_ANIM[kind];
  const s2 = coupledFeedToWorldSkill(pair.slot2, anims[0], baseDamage, 2, kind);
  const s3 = coupledFeedToWorldSkill(pair.slot3, anims[1], baseDamage, 3, kind);
  if (!s2 && !s3) return skills;

  const out = [...skills];
  if (s2) out[1] = s2;
  if (s3) out[2] = s3;
  return out;
}

export interface EquippedSkillOptions {
  offhand?: GearItemRef;
  weaponSkillsDoc?: GrudgeWeaponSkillsDoc;
  /** Hold F (block) — required for SHIELD/TOME to replace hotbar slots 2 & 3. */
  blocking?: boolean;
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
    if (out.length >= SKILL_SLOT_COUNT) break;
  }
  return out;
}

/** Six hotbar skills for an API weapon type (SWORD, BOW, SCYTHE, …). */
export function skillsForApiWeapon(apiId: string | null | undefined): WorldSkill[] {
  if (!apiId) return [];
  const tree = API_WEAPON_TREE_BY_ID[apiId.toUpperCase() as ApiWeaponId];
  if (!tree) return [];
  return nodesToWorldSkills(
    tree.nodes.map((node) => ({ node, baseDamage: tree.baseDamage })),
  );
}

/** Resolve omni / gait pack for an API weapon (locomotion stance). */
export function animPackForApiWeapon(
  apiId: string | null | undefined,
  fallback: AnimPack = "unarmed",
): AnimPack {
  return locoProfileForApiWeapon(apiId, fallback as import("@workspace/game-content").AnimPackId)
    .omniPack as AnimPack;
}

/**
 * Primary world skill resolver: equipped API weapon type wins; else loadout pack.
 * Known API ids (SWORD, BOW, SHIELD, …) never fall back to legacy invented trees —
 * only live feed skills from the matrix (SHIELD/TOME off-hand modifiers may have 0).
 */
export function skillsForEquipped(
  apiWeaponId: string | null | undefined,
  pack: AnimPack,
  options?: EquippedSkillOptions,
): WorldSkill[] {
  let skills: WorldSkill[];
  if (apiWeaponId) {
    const id = apiWeaponId.toUpperCase() as ApiWeaponId;
    if (id in API_WEAPON_TREE_BY_ID) {
      skills = skillsForApiWeapon(id);
    } else {
      skills = skillsForPack(pack);
    }
  } else {
    skills = skillsForPack(pack);
  }
  if (options?.blocking && options?.offhand && options?.weaponSkillsDoc) {
    skills = applyOffhandCouplingToWorldSkills(
      skills,
      options.weaponSkillsDoc,
      apiWeaponId,
      options.offhand,
      true,
    );
  }
  return skills;
}

export function skillsForPack(pack: AnimPack): WorldSkill[] {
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
    // A sword-and-board loadout also gets the shield tactics tree.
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

// ── Light-attack combo chains (one click → the next swing in the chain) ────────
//
// The light attack (KeyV) cycles these baked clips in order; the AnimationDirector
// buffers each press so multi-click chains crossfade into a real combo instead of
// replaying one swing. Only melee packs combo — bow/magic have no entry and fall
// back to their single thematic shot/cast (the loadout's `attack` clip). Keys are
// resolved to baked paths through ANIM_BY_KEY so this reuses game-content's single
// source of truth and never hard-codes clip paths.
const ATTACK_COMBO_KEYS: Partial<Record<AnimPack, string[]>> = {
  sword_shield: ["sword_attack_a", "sword_attack_b", "sword_attack_c", "sword_combo_finisher"],
  longbow: ["bow_shot", "throw_overhand", "bow_shot", "marvel_melee"],
  magic: ["magic_cast", "venom_symbiote", "venom_tentacles_a", "run_jump_attack"],
  unarmed: [
    "venom_attack_a",
    "venom_attack_b",
    "venom_attack_c",
    "venom_tentacles_a",
  ],
};

/** Per-API-weapon light-attack chains (overrides pack default when equipped). */
const ATTACK_COMBO_BY_API: Partial<Record<ApiWeaponId, string[]>> = {
  SWORD: ["sword_attack_a", "sword_attack_b", "sword_attack_c", "sword_combo_finisher"],
  GREATSWORD: ["sword_attack_c", "sword_combo_finisher", "sword_dash_attack", "run_jump_attack"],
  AXE: ["sword_attack_c", "sword_attack_b", "unarmed_spin", "sword_combo_finisher"],
  GREATAXE: ["sword_attack_c", "unarmed_spin", "sword_combo_finisher", "run_jump_attack"],
  HAMMER: ["sword_attack_c", "sword_combo_finisher", "unarmed_spin", "run_jump_attack"],
  MACE: ["sword_attack_c", "shield_bash", "unarmed_spin", "magic_cast"],
  SPEAR: ["sword_attack_b", "sword_dash_attack", "sword_attack_a", "sword_combo_finisher"],
  DAGGER: ["sword_attack_a", "sword_dash_attack", "venom_attack_b", "marvel_stealth"],
  SHIELD: ["shield_bash", "sword_block", "sword_attack_a", "sword_dash_attack"],
  BOW: ["bow_shot", "throw_overhand", "bow_shot", "marvel_melee"],
  CROSSBOW: ["bow_shot", "throw_overhand", "bow_shot", "sword_attack_b"],
  GUN: ["rifle_fire", "rifle_fire_2", "rifle_reload", "rifle_melee"],
  STAFF: ["magic_cast", "venom_symbiote", "venom_shackle", "run_jump_attack"],
  WAND: ["magic_cast", "venom_symbiote", "venom_tentacles_a", "run_jump_attack"],
  TOME: ["magic_cast", "venom_symbiote", "venom_shackle", "venom_tentacles_b"],
  SCYTHE: ["venom_attack_a", "venom_attack_b", "venom_tentacles_a", "venom_attack_c"],
};

/**
 * Baked clip paths (no `.json`) for a pack's light-attack combo, in order. Empty
 * when the pack has no combo defined — the caller then falls back to the single
 * loadout attack clip (current behaviour for bow/magic).
 */
function keysToBakedPaths(keys: string[] | undefined): string[] {
  if (!keys) return [];
  const out: string[] = [];
  for (const k of keys) {
    const baked = ANIM_BY_KEY[k]?.baked;
    if (typeof baked === "string") out.push(baked);
  }
  return out;
}

export function attackComboFor(pack: AnimPack): string[] {
  return keysToBakedPaths(ATTACK_COMBO_KEYS[pack]);
}

/** Light-attack combo for the equipped API weapon, else the loadout pack. */
export function attackComboForWeapon(
  apiWeaponId: string | null | undefined,
  pack: AnimPack,
): string[] {
  if (apiWeaponId) {
    const api = keysToBakedPaths(
      ATTACK_COMBO_BY_API[apiWeaponId.toUpperCase() as ApiWeaponId],
    );
    if (api.length > 0) return api;
  }
  return attackComboFor(pack);
}