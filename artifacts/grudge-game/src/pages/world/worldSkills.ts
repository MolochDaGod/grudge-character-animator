import {
  ANIM_BY_KEY,
  CAST_FOLLOW_BY_SKILL,
  WEAPON_SKILL_TREE_BY_TYPE,
  skillBlendFor,
  skillCastExtendFor,
  weaponSkillDamage,
  weaponSkillDamageType,
  type WeaponSkillNode,
  type WeaponType,
} from "@workspace/game-content";
import type { AnimPack } from "@workspace/character-kit";
import { SKILL_SLOT_COUNT } from "@/lib/actionBar";

// ── World skill derivation ────────────────────────────────────────────────────
//
// The /world animator binds the equipped loadout's weapon skills to hotkeys and
// HUD buttons. A loadout carries an `animPack` (the stance/clip family), which we
// map to a `WeaponType` to pull that weapon's skill tree from game-content. Only
// nodes whose `animKey` resolves to a REAL baked clip are surfaced — the rest are
// catalog placeholders with no asset to play. Capped at the 6 hotkey slots.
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

  const out: WorldSkill[] = [];
  for (const { node, baseDamage } of sources) {
    if (!node.animKey) continue;
    const def = ANIM_BY_KEY[node.animKey];
    if (!def?.baked) continue; // only skills with a real baked asset are playable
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
    });
    if (out.length >= SKILL_SLOT_COUNT) break;
  }
  return out;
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
  unarmed: [
    "venom_attack_a",
    "venom_attack_b",
    "venom_attack_c",
    "venom_tentacles_a",
  ],
};

/**
 * Baked clip paths (no `.json`) for a pack's light-attack combo, in order. Empty
 * when the pack has no combo defined — the caller then falls back to the single
 * loadout attack clip (current behaviour for bow/magic).
 */
export function attackComboFor(pack: AnimPack): string[] {
  const keys = ATTACK_COMBO_KEYS[pack];
  if (!keys) return [];
  const out: string[] = [];
  for (const k of keys) {
    const baked = ANIM_BY_KEY[k]?.baked;
    if (typeof baked === "string") out.push(baked);
  }
  return out;
}