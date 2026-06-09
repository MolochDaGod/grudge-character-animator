import {
  ANIM_BY_KEY,
  WEAPON_SKILL_TREE_BY_TYPE,
  type WeaponType,
} from "@workspace/game-content";
import type { AnimPack } from "@workspace/character-kit";

// ── World skill derivation ────────────────────────────────────────────────────
//
// The /world animator binds the equipped loadout's weapon skills to hotkeys and
// HUD buttons. A loadout carries an `animPack` (the stance/clip family), which we
// map to a `WeaponType` to pull that weapon's skill tree from game-content. Only
// nodes whose `animKey` resolves to a REAL baked clip are surfaced — the rest are
// catalog placeholders with no asset to play. Capped at the 6 hotkey slots.

export interface WorldSkill {
  id: string;
  label: string;
  animKey: string;
  /** Baked clip path (no `.json`) to play on the live character. */
  baked: string;
  description: string;
  /** Display label for the bound hotkey (e.g. "Q"). */
  hotkey: string;
  /** Cooldown seconds (informational; not enforced in the trial). */
  cooldown?: number;
}

// Skill slot keys — deliberately outside the reserved Digit/Numpad 1-9 range
// (owned by emotes per the project convention) and clear of the WASD movement
// cluster. `code`/`label` stay in lockstep for the HUD legend + the input hook.
export const SKILL_KEY_CODES = ["KeyQ", "KeyE", "KeyR", "KeyF", "KeyG", "KeyT"] as const;
export const SKILL_KEY_LABELS = ["Q", "E", "R", "F", "G", "T"] as const;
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

// Unarmed has no weapon tree, so fall back to a curated set of unarmed/throw clips.
const UNARMED_KEYS = ["unarmed_hook", "unarmed_uppercut", "unarmed_spin", "throw_overhand"];

interface SkillSource {
  id: string;
  label: string;
  animKey?: string;
  description: string;
  cooldown?: number;
}

export function skillsForPack(pack: AnimPack): WorldSkill[] {
  const weapon = PACK_WEAPON[pack];
  let sources: SkillSource[] = [];

  if (weapon === "unarmed") {
    sources = UNARMED_KEYS.map((k) => {
      const def = ANIM_BY_KEY[k];
      return { id: k, label: def?.label ?? k, animKey: k, description: "Unarmed strike." };
    });
  } else {
    const tree = WEAPON_SKILL_TREE_BY_TYPE[weapon];
    sources = tree ? [...tree.nodes] : [];
    // A sword-and-board loadout also gets the shield tactics tree.
    if (pack === "sword_shield") {
      const shield = WEAPON_SKILL_TREE_BY_TYPE["shield"];
      if (shield) sources = sources.concat(shield.nodes);
    }
  }

  const out: WorldSkill[] = [];
  for (const node of sources) {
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
      hotkey: SKILL_KEY_LABELS[out.length] ?? "",
    });
    if (out.length >= SKILL_KEY_CODES.length) break;
  }
  return out;
}
