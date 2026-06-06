// ── Weapon skill trees ────────────────────────────────────────────────────────
//
// Per weapon-type skill progression, independent of class. A character's usable
// weapon skills = (class tree) ∪ (the equipped weapon's tree). Each node binds
// an animation key (animations.ts) and effect ids, mirroring the class tree
// shape so a single UI can render both.

import type { WeaponType } from "./index";

export interface WeaponSkillNode {
  id: string;
  label: string;
  /** Unlock rank within the weapon tree (1 = base, higher = deeper). */
  rank: number;
  animKey?: string;
  effects: string[];
  cooldown?: number;
  description: string;
}

export interface WeaponSkillTree {
  type: WeaponType;
  label: string;
  nodes: WeaponSkillNode[];
}

export const WEAPON_SKILL_TREES: WeaponSkillTree[] = [
  {
    type: "sword",
    label: "Swordsmanship",
    nodes: [
      { id: "sword.slash", label: "Slash Combo", rank: 1, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], cooldown: 0, description: "Three-hit chaining slash." },
      { id: "sword.dash", label: "Dash Strike", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 8, description: "Close distance with a thrust." },
      { id: "sword.finisher", label: "Crescent Finisher", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.warrior.ground_slam"], cooldown: 14, description: "Heavy spinning finisher." },
      { id: "sword.throw", label: "Blade Throw", rank: 4, animKey: "mainhand_throw", effects: ["fx.ranger.piercing_shot"], cooldown: 11, description: "Hurl the main-hand blade on a returning arc." },
    ],
  },
  {
    type: "axe",
    label: "Axe Mastery",
    nodes: [
      { id: "axe.chop", label: "Heavy Chop", rank: 1, animKey: "chop_tree", effects: ["fx.warrior.cleave"], cooldown: 0, description: "Overhead chopping blow." },
      { id: "axe.rend", label: "Rend", rank: 2, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], cooldown: 9, description: "Bleeding wound over time." },
    ],
  },
  {
    type: "hammer",
    label: "Hammer Mastery",
    nodes: [
      { id: "hammer.smash", label: "Smash", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.ground_slam"], cooldown: 0, description: "Crushing downward strike." },
      { id: "hammer.quake", label: "Quake", rank: 2, animKey: "sword_combo_finisher", effects: ["fx.warrior.ground_slam"], cooldown: 16, description: "Ground-shaking shockwave." },
    ],
  },
  {
    type: "spear",
    label: "Spearmanship",
    nodes: [
      { id: "spear.thrust", label: "Thrust", rank: 1, animKey: "sword_attack_b", effects: ["fx.ranger.piercing_shot"], cooldown: 0, description: "Long-reach piercing thrust." },
      { id: "spear.sweep", label: "Sweep", rank: 2, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 10, description: "Wide knockback sweep." },
    ],
  },
  {
    type: "staff",
    label: "Staff Channeling",
    nodes: [
      { id: "staff.bolt", label: "Arcane Bolt", rank: 1, animKey: "sword_attack_a", effects: ["fx.mage.firebolt"], cooldown: 0, description: "Channeled magic bolt." },
      { id: "staff.nova", label: "Nova", rank: 2, animKey: "sword_attack_b", effects: ["fx.mage.frost_nova"], cooldown: 12, description: "Radial elemental burst." },
    ],
  },
  {
    type: "bow",
    label: "Archery",
    nodes: [
      { id: "bow.shot", label: "Quick Shot", rank: 1, animKey: "throw_overhand", effects: ["fx.ranger.piercing_shot"], cooldown: 0, description: "Fast aimed arrow." },
      { id: "bow.volley", label: "Volley", rank: 2, animKey: "throw_overhand", effects: ["fx.ranger.volley"], cooldown: 13, description: "Area arrow rain." },
    ],
  },
  {
    type: "dagger",
    label: "Knifeplay",
    nodes: [
      { id: "dagger.stab", label: "Double Stab", rank: 1, animKey: "dagger_stab_a", effects: ["fx.ranger.piercing_shot"], cooldown: 0, description: "Rapid twin stab." },
      { id: "dagger.backstab", label: "Backstab", rank: 2, animKey: "sword_dash_attack", effects: ["fx.ranger.camouflage"], cooldown: 12, description: "High-damage strike from stealth." },
      { id: "dagger.dual_flurry", label: "Dual-Wield Flurry", rank: 3, animKey: "dagger_stab_b", effects: ["fx.ranger.piercing_shot"], cooldown: 10, description: "Alternating stabs with both blades." },
    ],
  },
  {
    type: "mace",
    label: "Mace Mastery",
    nodes: [
      { id: "mace.bash", label: "Bash", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.ground_slam"], cooldown: 0, description: "Stunning blunt strike." },
    ],
  },
  {
    type: "shield",
    label: "Shield Tactics",
    nodes: [
      { id: "shield.bash", label: "Shield Bash", rank: 1, animKey: "shield_bash", effects: ["fx.warrior.ground_slam"], cooldown: 6, description: "Stagger with the shield." },
      { id: "shield.dash", label: "Shield Charge", rank: 2, animKey: "shield_dash", effects: ["fx.warrior.cleave"], cooldown: 10, description: "Charge through enemies." },
      { id: "shield.throw", label: "Shield Throw", rank: 3, animKey: "shield_throw", effects: ["fx.warrior.cleave"], cooldown: 12, description: "Hurl the shield on a returning boomerang arc." },
    ],
  },
  {
    type: "other",
    label: "Firearms",
    nodes: [
      { id: "pistol.shot", label: "Pistol Shot", rank: 1, animKey: "pistol_gunplay", effects: ["fx.ranger.piercing_shot"], cooldown: 0, description: "Quick aimed pistol round." },
      { id: "pistol.gunplay", label: "Gunplay", rank: 2, animKey: "pistol_gunplay", effects: ["fx.ranger.piercing_shot"], cooldown: 7, description: "Flurry of close-range shots." },
      { id: "pistol.deadeye", label: "Deadeye", rank: 3, animKey: "pistol_gunplay", effects: ["fx.ranger.volley"], cooldown: 14, description: "Precision burst into multiple foes." },
    ],
  },
  {
    type: "pick",
    label: "Pickaxe (Harvest)",
    nodes: [
      { id: "pick.mine", label: "Mine", rank: 1, animKey: "mine", effects: [], cooldown: 0, description: "Break ore and stone nodes." },
    ],
  },
];

export const WEAPON_SKILL_TREE_BY_TYPE: Partial<Record<WeaponType, WeaponSkillTree>> =
  Object.fromEntries(WEAPON_SKILL_TREES.map((t) => [t.type, t]));
