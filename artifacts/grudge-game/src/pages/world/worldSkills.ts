import {
  ANIM_BY_KEY,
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

// Caster windup (ported from the lab's hover-cast timing): magic/staff skills play
// their clip as a deliberate, slowed spell channel before settling back to
// locomotion. Melee/ranged packs stay instant (no `cast`). `CAST_EXTEND` is the
// slow factor (clip duration ×).
// Unarmed has no weapon tree, so fall back to a curated set of unarmed/throw clips.
const UNARMED_KEYS = ["unarmed_hook", "unarmed_uppercut", "unarmed_spin", "throw_overhand"];
const UNARMED_EFFECTS: Record<string, string[]> = {
  unarmed_hook: ["fx.warrior.cleave"],
  unarmed_uppercut: ["fx.warrior.cleave"],
  unarmed_spin: ["fx.warrior.cleave"],
  throw_overhand: ["fx.ranger.piercing_shot"],
};
const UNARMED_BASE_DAMAGE = 12;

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
    sources = UNARMED_KEYS.map((k) => {
      const def = ANIM_BY_KEY[k];
      const node: WeaponSkillNode = {
        id: k,
        label: def?.label ?? k,
        rank: 1,
        animKey: k,
        effects: UNARMED_EFFECTS[k] ?? ["fx.warrior.cleave"],
        cooldown: 0,
        power: 1,
        cost: { stamina: 5 },
        description: "Unarmed strike.",
      };
      return { node, baseDamage: UNARMED_BASE_DAMAGE };
    });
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
      cast: skillCastExtendFor(node.id) > 1 ? { extend: skillCastExtendFor(node.id) } : undefined,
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
  unarmed: ["unarmed_hook", "unarmed_uppercut", "unarmed_spin"],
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
