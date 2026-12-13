// ── Weapon skill trees ────────────────────────────────────────────────────────
//
// Per weapon-type skill progression, independent of class. A character's usable
// weapon skills = (class tree) ∪ (the equipped weapon's tree). Each node binds
// an animation key (animations.ts) and effect ids, mirroring the class tree
// shape so a single UI can render both.
//
// Each node also carries data-driven combat numbers — a `power` scalar over the
// weapon family's `baseDamage`, a resource `cost`, and a `damageType` — so the
// /world action bar, the HUD, and the panels can all show icon + cost + damage
// without any hard-coded values in the UI layer.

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
  /** Damage scalar over the weapon family's base hit (1 = a normal swing). */
  power?: number;
  /** Resource cost to use the skill. */
  cost?: { mana?: number; stamina?: number };
  /** Mitigated by defense (physical) or resistance (magical). Default physical. */
  damageType?: "physical" | "magical";
  /** Action-bar slot 1..6 when sourced from the API weapon matrix. */
  hotbarSlot?: 1 | 2 | 3 | 4 | 5 | 6;
  /** Feed slot family: primary / secondary / ability (signature) / ultimate. */
  slotKind?: "primary" | "secondary" | "ability" | "ultimate";
}

export interface WeaponSkillTree {
  type: WeaponType;
  label: string;
  /** Base damage of a normal hit with this weapon family. */
  baseDamage: number;
  nodes: WeaponSkillNode[];
}

export const WEAPON_SKILL_TREES: WeaponSkillTree[] = [
  {
    type: "sword",
    label: "Swordsmanship",
    baseDamage: 18,
    nodes: [
      // Slot 1 — simple 1H slash (sword_combo_finisher is normal slash attacks).
      { id: "sword.slash", label: "Slash", rank: 1, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 0, power: 1, cost: { stamina: 6 }, description: "Simple slash attacks — basic 1H light attack.", hotbarSlot: 1, slotKind: "primary" },
      { id: "sword.two_hit", label: "Two-Hit Combo", rank: 1, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], cooldown: 0, power: 1.15, cost: { stamina: 8 }, description: "Solid two-hit sword combo — strong skill when timed properly.", hotbarSlot: 2, slotKind: "primary" },
      { id: "sword.spin_high", label: "High Spin", rank: 2, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], cooldown: 6, power: 1.35, cost: { stamina: 14 }, description: "High spinning attack, clears space around you." },
      { id: "sword.spin_low", label: "Low Sweep", rank: 2, animKey: "spin_low", effects: ["fx.warrior.cleave"], cooldown: 7, power: 1.25, cost: { stamina: 14 }, description: "Low spinning sweep — trips and knocks feet." },
      { id: "sword.dash", label: "Dash Strike", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 8, power: 1.4, cost: { stamina: 18 }, description: "Close distance with a thrust." },
      // wall_grab clip — Scorpion/Link spear grab-throw (projectile → pull stun → shoulder toss).
      // wall_grab → locomotion/climbup_1m (pull/mantle proxy until grab-throw bake lands).
      { id: "sword.spear_grab", label: "Spear Grab", rank: 3, animKey: "wall_grab", effects: ["fx.warrior.cleave"], cooldown: 12, power: 1.6, cost: { stamina: 20 }, description: "Fire a grab line; on hit pull the foe in (stunned) and throw them over your shoulder.", hotbarSlot: 5, slotKind: "secondary" },
    ],
  },
  {
    type: "axe",
    label: "Axe Mastery",
    baseDamage: 24,
    nodes: [
      { id: "axe.chop", label: "High Spin", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], cooldown: 0, power: 1.1, cost: { stamina: 10 }, description: "High spinning axe attack." },
      { id: "axe.rend", label: "Rend", rank: 2, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], cooldown: 9, power: 1.6, cost: { stamina: 20 }, description: "Bleeding wound over time." },
      { id: "axe.cleave", label: "Whirlwind", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 14, power: 2.1, cost: { stamina: 28 }, description: "Spinning axe cleave." },
    ],
  },
  {
    type: "hammer",
    label: "Hammer Mastery",
    baseDamage: 30,
    nodes: [
      { id: "hammer.smash", label: "High Spin", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.ground_slam"], cooldown: 0, power: 1.2, cost: { stamina: 12 }, description: "High spinning hammer blow." },
      { id: "hammer.quake", label: "Quake", rank: 2, animKey: "sword_combo_finisher", effects: ["fx.warrior.ground_slam"], cooldown: 16, power: 2.4, cost: { stamina: 34 }, description: "Ground-shaking shockwave." },
    ],
  },
  {
    type: "spear",
    label: "Spearmanship",
    baseDamage: 16,
    nodes: [
      { id: "spear.thrust", label: "Thrust", rank: 1, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], cooldown: 0, power: 1, cost: { stamina: 8 }, description: "Long-reach piercing thrust." },
      { id: "spear.sweep", label: "Low Sweep", rank: 2, animKey: "spin_low", effects: ["fx.warrior.cleave"], cooldown: 10, power: 1.5, cost: { stamina: 20 }, description: "Low spinning sweep knockback." },
    ],
  },
  {
    type: "staff",
    label: "Staff Channeling",
    baseDamage: 22,
    nodes: [
      { id: "staff.bolt", label: "Arcane Bolt", rank: 1, animKey: "staffattack", effects: ["fx.mage.arcane"], cooldown: 0, power: 1.2, cost: { mana: 14 }, damageType: "magical", description: "Quickcast bolt from staff tip — staffattack pose." },
      { id: "staff.nova", label: "Nova", rank: 2, animKey: "magic_cast", effects: ["fx.mage.frost_nova"], cooldown: 12, power: 2, cost: { mana: 30 }, damageType: "magical", description: "Radial elemental burst." },
      { id: "staff.lance", label: "Arcane Lance", rank: 3, animKey: "staffattack", effects: ["fx.mage.firebolt"], cooldown: 16, power: 2.4, cost: { mana: 36 }, damageType: "magical", description: "Long-range arcane strike." },
    ],
  },
  {
    type: "bow",
    label: "Archery",
    baseDamage: 14,
    nodes: [
      { id: "bow.shot", label: "Quick Shot", rank: 1, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], cooldown: 0, power: 1, cost: { stamina: 6 }, description: "Fast aimed arrow." },
      { id: "bow.volley", label: "Volley", rank: 2, animKey: "bow_shot", effects: ["fx.ranger.volley"], cooldown: 13, power: 1.8, cost: { stamina: 24 }, description: "Area arrow rain." },
      { id: "bow.pierce", label: "Piercing Shot", rank: 3, animKey: "bow_overdraw", effects: ["fx.ranger.piercing_shot"], cooldown: 10, power: 2.2, cost: { stamina: 20 }, description: "Armor-piercing aimed shot." },
    ],
  },
  {
    type: "dagger",
    label: "Knifeplay",
    baseDamage: 10,
    nodes: [
      { id: "dagger.stab", label: "Two-Hit Combo", rank: 1, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], cooldown: 0, power: 1.1, cost: { stamina: 6 }, description: "Rapid two-hit blade combo." },
      { id: "dagger.backstab", label: "Backstab", rank: 2, animKey: "sword_dash_attack", effects: ["fx.ranger.camouflage"], cooldown: 12, power: 2.6, cost: { stamina: 22 }, description: "High-damage strike from stealth." },
    ],
  },
  {
    type: "mace",
    label: "Mace Mastery",
    baseDamage: 26,
    nodes: [
      { id: "mace.bash", label: "High Spin", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.ground_slam"], cooldown: 0, power: 1.2, cost: { stamina: 12 }, description: "High spinning mace attack." },
    ],
  },
  {
    type: "shield",
    label: "Shield Tactics",
    baseDamage: 12,
    nodes: [
      // torch_run body — forward shield smash with dash + high MM knockback.
      { id: "shield.bash", label: "Shield Smash", rank: 1, animKey: "torch_run", effects: ["fx.warrior.ground_slam"], cooldown: 5, power: 2.4, cost: { stamina: 16 }, description: "Dash-in shield smash — high momentum knockback (torch_run).", hotbarSlot: 1, slotKind: "primary" },
      { id: "shield.smash", label: "Shield Smash", rank: 2, animKey: "torch_run", effects: ["fx.warrior.ground_slam"], cooldown: 5, power: 2.6, cost: { stamina: 18 }, description: "Heavy shield smash dash — high MM impact.", hotbarSlot: 2, slotKind: "primary" },
      { id: "shield.block", label: "Shield Block", rank: 1, animKey: "sword_block", effects: ["fx.warrior.cleave"], cooldown: 0, power: 0.2, cost: { stamina: 4 }, description: "Raise the shield and hold block." },
      { id: "shield.dash", label: "Shield Charge", rank: 2, animKey: "torch_run", effects: ["fx.warrior.ground_slam"], cooldown: 9, power: 2.2, cost: { stamina: 20 }, description: "Shield charge using torch_run smash — dash + high MM.", hotbarSlot: 3, slotKind: "secondary" },
    ],
  },
  {
    type: "pick",
    label: "Pickaxe (Harvest)",
    baseDamage: 8,
    nodes: [
      // mine bake missing — sword overhead smash is the closest staged dig/strike body.
      { id: "pick.mine", label: "Mine", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.ground_slam"], cooldown: 0, power: 1, cost: { stamina: 6 }, description: "Break ore and stone nodes." },
    ],
  },
  {
    type: "fishing",
    label: "Fieldcraft",
    baseDamage: 0,
    nodes: [
      // plant_seed kneel/work body — apply bandage & reload gun share this motion.
      { id: "field.bandage", label: "Apply Bandage", rank: 1, animKey: "apply_bandage", effects: [], cooldown: 8, power: 0, cost: { stamina: 4 }, description: "Wrap wounds (plant_seed hands motion)." },
      { id: "field.reload", label: "Reload Gun", rank: 1, animKey: "reload_gun", effects: [], cooldown: 2, power: 0, cost: { stamina: 4 }, description: "Reload firearm (plant_seed hands motion)." },
    ],
  },
  {
    type: "fishing",
    label: "Angling",
    baseDamage: 4,
    nodes: [
      { id: "fish.cast", label: "Cast Line", rank: 1, animKey: "fishing_cast", effects: ["fx.ranger.piercing_shot"], cooldown: 0, power: 1, cost: { stamina: 4 }, description: "Cast into a fishing spot." },
      { id: "fish.idle", label: "Hold Line", rank: 2, animKey: "fishing_idle", effects: [], cooldown: 0, power: 0.5, cost: { stamina: 2 }, description: "Wait with line in the water." },
      { id: "fish.reel", label: "Reel In", rank: 3, animKey: "fishing_reel", effects: [], cooldown: 0, power: 0.8, cost: { stamina: 3 }, description: "Reel while fighting a hooked fish." },
      { id: "fish.catch", label: "Land Fish", rank: 4, animKey: "fishing_catch", effects: [], cooldown: 2, power: 1, cost: { stamina: 5 }, description: "Pull the fish out of the water." },
    ],
  },
  {
    type: "other",
    label: "Unarmed Mastery",
    baseDamage: 14,
    nodes: [
      { id: "unarmed.jab", label: "Jab", rank: 1, animKey: "unarmed_punch", effects: ["fx.warrior.cleave"], cooldown: 0, power: 1.15, cost: { stamina: 8 }, description: "Quick straight punch." },
      { id: "unarmed.hook", label: "Hook", rank: 1, animKey: "unarmed_hook", effects: ["fx.warrior.cleave"], cooldown: 0, power: 1.1, cost: { stamina: 7 }, description: "Heavy hook from the hip." },
      { id: "unarmed.spin", label: "Spin Kick", rank: 2, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 6, power: 1.35, cost: { stamina: 14 }, description: "Wide spinning strike." },
      { id: "unarmed.channel", label: "Focus", rank: 2, animKey: "magic_cast_2h", effects: ["fx.mage.arcane"], cooldown: 12, power: 1.6, cost: { mana: 22 }, damageType: "magical", description: "Channel energy over your stance." },
      { id: "unarmed.leap", label: "Leap Strike", rank: 3, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 16, power: 1.8, cost: { stamina: 28 }, description: "Running jump attack." },
    ],
  },
];

export const WEAPON_SKILL_TREE_BY_TYPE: Partial<Record<WeaponType, WeaponSkillTree>> =
  Object.fromEntries(WEAPON_SKILL_TREES.map((t) => [t.type, t]));

/** Display damage for a weapon-skill node = round(baseDamage × power). */
export function weaponSkillDamage(baseDamage: number, node: WeaponSkillNode): number {
  return Math.round(baseDamage * (node.power ?? 1));
}

/** A node's damage type (defaults to physical). */
export function weaponSkillDamageType(node: WeaponSkillNode): "physical" | "magical" {
  return node.damageType ?? "physical";
}
