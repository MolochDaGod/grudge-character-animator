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
  CAST_FOLLOW_BY_SKILL,
  skillBlendFor,
  skillCastExtendFor,
  weaponSkillDamage,
  weaponSkillDamageType,
  type ApiWeaponId,
  type WeaponSkillNode,
} from "@workspace/game-content";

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
    cast: castForNode(node),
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