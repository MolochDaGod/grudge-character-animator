import type { AnimPackId } from "@workspace/game-content";
import {
  attackComboFor,
  attackComboForWeapon,
  animPackForApiWeapon as animPackForApiWeaponCore,
  DODGE_KEY_CODE,
  DODGE_KEY_LABEL,
  skillsForApiWeapon,
  skillsForEquipped as skillsForEquippedCore,
  skillsForPack,
  STOP_KEY_CODE,
  STOP_KEY_LABEL,
  type WorldSkill,
} from "@workspace/game-content";
import type { AnimPack } from "@workspace/character-kit";
import { SKILL_SLOT_COUNT } from "@/lib/actionBar";
import {
  offhandModifierKind,
  resolveOffhandCoupling,
  type GearItemRef,
} from "@/lib/grudge-api/offhandCoupling";
import { feedIconBySkillId } from "@/lib/grudge-api/hooks";
import type { FlatWeaponSkill, GrudgeWeaponSkillsDoc } from "@/lib/grudge-api/types";
import type { WeaponBarSlots } from "./worldWeaponSkills";
import { resolveWeaponBarSkills } from "./worldWeaponSkills";
import {
  ANIM_BY_KEY,
  API_WEAPON_TREE_BY_ID,
  locoProfileForApiWeapon,
  castPhasesForSkill,
  WEAPON_SKILL_TREE_BY_TYPE,
  CAST_FOLLOW_BY_SKILL,
  skillBlendFor,
  weaponSkillDamage,
  weaponSkillDamageType,
  type ApiWeaponId,
  type WeaponSkillNode,
} from "@workspace/game-content";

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
   * Optional multi-phase cast timing. `extend > 1` slows the windup clip (cast timer).
   * `windup` defaults to plant_seed for casters; `follow` is the skill strike (or
   * CAST_FOLLOW loop). Absent = a normal instant one-shot.
   */
  cast?: { extend: number; windup?: string; follow?: string };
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

/**
 * Cast-timer phases: plant_seed windup (slowed by extend) → skill strike / follow loop.
 * Callers pass `cast.windup` as the requestSkill `rel` when present.
 */
function castForNode(
  node: WeaponSkillNode,
  skillStrikeBaked: string,
): WorldSkill["cast"] | undefined {
  const phases = castPhasesForSkill(node.id, skillStrikeBaked);
  if (!phases) return undefined;
  return {
    extend: phases.extend,
    windup: phases.windup,
    follow: phases.follow,
  };
}

// A source pairs a skill node with the base damage of its weapon family so the
// shared `weaponSkillDamage` helper can resolve a display number.
interface SkillSource {
  node: WeaponSkillNode;
  baseDamage: number;
export {
  attackComboFor,
  attackComboForWeapon,
  DODGE_KEY_CODE,
  DODGE_KEY_LABEL,
  skillsForApiWeapon,
  skillsForPack,
  STOP_KEY_CODE,
  STOP_KEY_LABEL,
  type WorldSkill,
};

export function animPackForApiWeapon(
  apiId: string | null | undefined,
  fallback: AnimPack = "unarmed",
): AnimPack {
  return animPackForApiWeaponCore(apiId, fallback as AnimPackId) as AnimPack;
}

/** Baked combat anims for coupled off-hand slots 2 & 3 (shield / tome). */
const COUPLED_SLOT_ANIM: Record<"shield" | "tome", readonly [string, string]> = {
  // Slot 2 = block, slot 3 = shield smash (torch_run + dash + high MM).
  shield: ["sword_block", "torch_run"],
  tome: ["venom_symbiote", "venom_shackle"],
  shield: ["sword_block", "shield_bash"],
  tome: ["magic_cast_2h", "magic_cast"],
};

const COUPLED_EFFECTS: Record<"shield" | "tome", string[]> = {
  shield: ["fx.warrior.cleave"],
  tome: ["fx.mage.arcane"],
};

function castForNode(node: WeaponSkillNode): WorldSkill["cast"] | undefined {
  const extend = skillCastExtendFor(node.id);
  const follow = CAST_FOLLOW_BY_SKILL[node.id];
  if (extend <= 1 && !follow) return undefined;
  return { extend: extend > 1 ? extend : 1, follow };
}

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
    cast: castForNode(node, def.baked),
    blend: skillBlendFor(node.id, node.animKey),
    hotbarSlot: node.hotbarSlot,
    slotKind: node.slotKind,
  };
}

function applyOffhandCouplingToWorldSkills(
  skills: (WorldSkill | null)[],
  doc: GrudgeWeaponSkillsDoc | undefined,
  mainApiId: string | null | undefined,
  offhand: GearItemRef,
  blocking: boolean,
): (WorldSkill | null)[] {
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
  /** Player-assigned weapon hotbar (slots 1–5); merged over API defaults when set. */
  weaponBar?: WeaponBarSlots;
  /** Equipped weapon tier — gates slot 4 (T2) and slot 5 (T3). */
  weaponTier?: number;
}

/** Attach live-feed icon paths to world skills by matching skill id. */
export function enrichSkillsWithFeedIcons(
  skills: WorldSkill[],
  doc: GrudgeWeaponSkillsDoc,
  apiWeaponId: string,
): WorldSkill[] {
  const icons = feedIconBySkillId(doc, apiWeaponId);
  if (!icons.size) return skills;
  return skills.map((sk) => {
    const icon = icons.get(sk.id);
    return icon ? { ...sk, icon } : sk;
  });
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
      cast: castForNode(node, def.baked),
      blend: skillBlendFor(node.id, node.animKey),
      hotbarSlot: node.hotbarSlot,
      slotKind: node.slotKind,
    });
    if (out.length >= SKILL_SLOT_COUNT) break;
/**
 * Primary world skill resolver: equipped API weapon type wins; else loadout pack.
 * Extends game-content core with live-feed icons and off-hand coupling while blocking.
 */
function mergeWeaponBarWithFallback(
  resolved: (WorldSkill | null)[],
  fallback: WorldSkill[],
): (WorldSkill | null)[] {
  const out: (WorldSkill | null)[] = [];
  for (let i = 0; i < SKILL_SLOT_COUNT; i++) {
    out.push(resolved[i] ?? fallback[i] ?? null);
  }
  return out;
}

function padFallbackSlots(fallback: WorldSkill[]): (WorldSkill | null)[] {
  const out: (WorldSkill | null)[] = [];
  for (let i = 0; i < SKILL_SLOT_COUNT; i++) out.push(fallback[i] ?? null);
  return out;
}

function enrichNullableSkillIcons(
  skills: (WorldSkill | null)[],
  doc: GrudgeWeaponSkillsDoc,
  apiWeaponId: string,
): (WorldSkill | null)[] {
  const icons = feedIconBySkillId(doc, apiWeaponId);
  if (!icons.size) return skills;
  return skills.map((sk) => {
    if (!sk) return sk;
    const icon = icons.get(sk.id);
    return icon ? { ...sk, icon } : sk;
  });
}

export function skillsForEquipped(
  apiWeaponId: string | null | undefined,
  pack: AnimPack,
  options?: EquippedSkillOptions,
): (WorldSkill | null)[] {
  const fallback = skillsForEquippedCore(apiWeaponId, pack as AnimPackId);
  let skills: (WorldSkill | null)[];
  if (options?.weaponBar?.some((id) => id)) {
    const resolved = resolveWeaponBarSkills(
      apiWeaponId,
      options.weaponBar,
      options.weaponSkillsDoc,
      options.weaponTier ?? 1,
      fallback,
    );
    skills = mergeWeaponBarWithFallback(resolved, fallback);
  } else {
    skills = padFallbackSlots(fallback);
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
  if (options?.weaponSkillsDoc && apiWeaponId) {
    skills = enrichNullableSkillIcons(skills, options.weaponSkillsDoc, apiWeaponId);
  }
  return skills;
}