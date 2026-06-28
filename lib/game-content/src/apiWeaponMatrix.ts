// AUTO-GENERATED from weaponSkills.json v3.1.0 — 16 types × 6 hotbar skills.
// Layout: slots 1–2 PRIMARY, 3–4 SECONDARY, 5 ABILITY signature, 6 ULTIMATE.
// Regenerate: node scripts/src/generate-weapon-matrix.mjs

import type { AnimPackId } from "./animDefaults";
import type { WeaponSkillNode, WeaponSkillTree } from "./weaponSkills";

/** API weapon-type ids (UPPERCASE) from the live ObjectStore feed. */
export type ApiWeaponId =
  | "SWORD"
  | "AXE"
  | "BOW"
  | "CROSSBOW"
  | "GUN"
  | "DAGGER"
  | "STAFF"
  | "HAMMER"
  | "SHIELD"
  | "GREATSWORD"
  | "GREATAXE"
  | "SPEAR"
  | "TOME"
  | "MACE"
  | "WAND"
  | "SCYTHE";

export const API_WEAPON_IDS: ApiWeaponId[] = [
  "SWORD",
  "AXE",
  "BOW",
  "CROSSBOW",
  "GUN",
  "DAGGER",
  "STAFF",
  "HAMMER",
  "SHIELD",
  "GREATSWORD",
  "GREATAXE",
  "SPEAR",
  "TOME",
  "MACE",
  "WAND",
  "SCYTHE",
];

/** Locomotion / stance pack each API weapon activates in /world (omni fallback). */
export const API_WEAPON_ANIM_PACK: Record<ApiWeaponId, AnimPackId> = {
  SWORD: "sword_shield",
  AXE: "sword_shield",
  BOW: "longbow",
  CROSSBOW: "longbow",
  GUN: "longbow",
  DAGGER: "unarmed",
  STAFF: "magic",
  HAMMER: "sword_shield",
  SHIELD: "sword_shield",
  GREATSWORD: "sword_shield",
  GREATAXE: "sword_shield",
  SPEAR: "sword_shield",
  TOME: "magic",
  MACE: "sword_shield",
  WAND: "magic",
  SCYTHE: "unarmed",
};

export const HOTBAR_SKILL_COUNT = 6;

/** Per-weapon skill trees keyed by API id — each tree has exactly 6 playable nodes. */
export const API_WEAPON_SKILL_TREES: Array<WeaponSkillTree & { apiId: ApiWeaponId }> = [
  {
    apiId: "SWORD",
    type: "sword" as never,
    label: "Sword",
    baseDamage: 18,
    nodes: [
      { id: "sword_vengeful_slash", label: "Vengeful Slash", rank: 1, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], power: 2.5, cost: {"stamina":6}, damageType: "physical", description: "Single-target slash, builds 1 Grudge Mark stack, max 3", hotbarSlot: 1, slotKind: "primary" },
      { id: "sword_lunging_strike", label: "Lunging Strike", rank: 1, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], cooldown: 2, power: 3.06, cost: {"stamina":9}, damageType: "physical", description: "Ranged thrust attack", hotbarSlot: 2, slotKind: "primary" },
      { id: "sword_blood_rush", label: "Blood Rush", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 8, power: 1.94, cost: {"stamina":12}, damageType: "physical", description: "Dash forward 8m, AoE damage", hotbarSlot: 3, slotKind: "secondary" },
      { id: "sword_iron_grudge", label: "Iron Grudge", rank: 2, animKey: "sword_block", effects: ["fx.warrior.cleave"], cooldown: 12, power: 0.5, cost: {"stamina":15}, damageType: "physical", description: "3s damage reduction + reflect", hotbarSlot: 4, slotKind: "secondary" },
      { id: "sword_deep_wound", label: "Deep Wound", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 4, power: 1.67, cost: {"stamina":18}, damageType: "physical", description: "Apply bleed stack", hotbarSlot: 5, slotKind: "ability" },
      { id: "sword_crimson_reprisal", label: "Crimson Reprisal", rank: 3, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 45, power: 8.33, cost: {"stamina":21}, damageType: "physical", description: "Large AoE slash, heals per enemy hit", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "AXE",
    type: "sword" as never,
    label: "Axe",
    baseDamage: 24,
    nodes: [
      { id: "axe_rending_chop", label: "Rending Chop", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], power: 2.08, cost: {"stamina":6}, damageType: "physical", description: "Single target, applies Bleed stack", hotbarSlot: 1, slotKind: "primary" },
      { id: "axe_lunging_chop", label: "Lunging Chop", rank: 1, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], cooldown: 2, power: 2.29, cost: {"stamina":9}, damageType: "physical", description: "Extended range chop", hotbarSlot: 2, slotKind: "primary" },
      { id: "axe_adrenaline_surge", label: "Adrenaline Surge", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 15, power: 0.5, cost: {"stamina":12}, damageType: "physical", description: "+Attack speed buff", hotbarSlot: 3, slotKind: "secondary" },
      { id: "axe_whirl_pain", label: "Whirl of Pain", rank: 2, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 10, power: 3.33, cost: {"stamina":15}, damageType: "physical", description: "Channeled AoE spin", hotbarSlot: 4, slotKind: "secondary" },
      { id: "axe_veinreaver", label: "Veinreaver", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 10, power: 2.29, cost: {"stamina":18}, damageType: "physical", description: "AoE lifesteal attack", hotbarSlot: 5, slotKind: "ability" },
      { id: "axe_apocalypse_cleave", label: "Apocalypse Cleave", rank: 3, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 50, power: 7.5, cost: {"stamina":21}, damageType: "physical", description: "Large knockback AoE", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "BOW",
    type: "sword" as never,
    label: "Bow",
    baseDamage: 14,
    nodes: [
      { id: "bow_quick_shot", label: "Quick Shot", rank: 1, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], power: 3.21, cost: {"stamina":6}, damageType: "physical", description: "Basic arrow shot", hotbarSlot: 1, slotKind: "primary" },
      { id: "bow_aimed_shot", label: "Aimed Shot", rank: 1, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], cooldown: 2, power: 5.71, cost: {"stamina":9}, damageType: "physical", description: "Charged precision shot", hotbarSlot: 2, slotKind: "primary" },
      { id: "bow_multishot", label: "Multishot", rank: 2, animKey: "throw_overhand", effects: ["fx.ranger.piercing_shot"], cooldown: 8, power: 2.5, cost: {"stamina":12}, damageType: "physical", description: "Fire 3 arrows at once", hotbarSlot: 3, slotKind: "secondary" },
      { id: "bow_piercing", label: "Piercing Shot", rank: 2, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], cooldown: 6, power: 4.29, cost: {"stamina":15}, damageType: "physical", description: "Arrow pierces through enemies", hotbarSlot: 4, slotKind: "secondary" },
      { id: "bow_poison_arrow", label: "Poison Arrow", rank: 3, animKey: "unarmed_spin", effects: ["fx.ranger.piercing_shot"], cooldown: 12, power: 2.14, cost: {"stamina":18}, damageType: "physical", description: "Spread poison DoT", hotbarSlot: 5, slotKind: "ability" },
      { id: "bow_arrow_rain", label: "Arrow Rain", rank: 3, animKey: "marvel_melee", effects: ["fx.ranger.piercing_shot"], cooldown: 45, power: 10.71, cost: {"stamina":21}, damageType: "physical", description: "Rain arrows on large area", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "CROSSBOW",
    type: "sword" as never,
    label: "Crossbow",
    baseDamage: 18,
    nodes: [
      { id: "xbow_heavy_bolt", label: "Heavy Bolt", rank: 1, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], power: 3.06, cost: {"stamina":6}, damageType: "physical", description: "Single shot, builds Mark", hotbarSlot: 1, slotKind: "primary" },
      { id: "xbow_rapid_fire", label: "Rapid Fire", rank: 1, animKey: "throw_overhand", effects: ["fx.ranger.piercing_shot"], cooldown: 3, power: 1.67, cost: {"stamina":9}, damageType: "physical", description: "Quick successive shots", hotbarSlot: 2, slotKind: "primary" },
      { id: "xbow_knockback_bolt", label: "Knockback Bolt", rank: 2, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], cooldown: 8, power: 2.22, cost: {"stamina":12}, damageType: "physical", description: "Push enemy back", hotbarSlot: 3, slotKind: "secondary" },
      { id: "xbow_trap_bolt", label: "Trap Bolt", rank: 2, animKey: "sword_attack_b", effects: ["fx.ranger.piercing_shot"], cooldown: 12, power: 1.39, cost: {"stamina":15}, damageType: "physical", description: "Root trap on ground", hotbarSlot: 4, slotKind: "secondary" },
      { id: "xbow_crimson_bolt", label: "Crimson Bolt", rank: 3, animKey: "marvel_melee", effects: ["fx.ranger.piercing_shot"], cooldown: 8, power: 2.5, cost: {"stamina":18}, damageType: "physical", description: "Bleed AoE damage", hotbarSlot: 5, slotKind: "ability" },
      { id: "xbow_sweeping_bolt", label: "Sweeping Bolt", rank: 3, animKey: "run_jump_attack", effects: ["fx.ranger.piercing_shot"], cooldown: 50, power: 11.11, cost: {"stamina":21}, damageType: "physical", description: "Piercing AoE line", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "GUN",
    type: "sword" as never,
    label: "Gun",
    baseDamage: 20,
    nodes: [
      { id: "gun_grudge_shot", label: "Grudge Shot", rank: 1, animKey: "rifle_fire", effects: ["fx.ranger.piercing_shot"], power: 3, cost: {"stamina":6}, damageType: "physical", description: "Single shot, builds Powder Mark. Hitscan 30m range.", hotbarSlot: 1, slotKind: "primary" },
      { id: "gun_quick_reload", label: "Quick Reload", rank: 1, animKey: "rifle_fire_2", effects: ["fx.ranger.piercing_shot"], cooldown: 15, power: 0.5, cost: {"stamina":9}, damageType: "physical", description: "Rapidly cycle the chamber, +40% attack speed for 4s", hotbarSlot: 2, slotKind: "primary" },
      { id: "gun_explosive_round", label: "Explosive Round", rank: 2, animKey: "rifle_reload", effects: ["fx.ranger.piercing_shot"], cooldown: 8, power: 3.5, cost: {"stamina":12}, damageType: "physical", description: "Fire incendiary shell that explodes on impact", hotbarSlot: 3, slotKind: "secondary" },
      { id: "gun_flame_burst", label: "Flame Burst", rank: 2, animKey: "rifle_melee", effects: ["fx.ranger.piercing_shot"], cooldown: 10, power: 2.5, cost: {"stamina":15}, damageType: "physical", description: "Spray ignited powder in a cone, setting ground ablaze", hotbarSlot: 4, slotKind: "secondary" },
      { id: "gun_shadow_shot", label: "Shadow Shot", rank: 3, animKey: "rifle_fire_2", effects: ["fx.ranger.piercing_shot"], cooldown: 12, power: 3, cost: {"stamina":18}, damageType: "physical", description: "Void-touched round that silences on impact and leaves darkness", hotbarSlot: 5, slotKind: "ability" },
      { id: "gun_demon_blast", label: "Demon Blast", rank: 3, animKey: "rifle_fire", effects: ["fx.ranger.piercing_shot"], cooldown: 55, power: 12.5, cost: {"stamina":21}, damageType: "physical", description: "Channel dark energy into the barrel, releasing a massive explosion that sends enemies flying", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "DAGGER",
    type: "sword" as never,
    label: "Dagger",
    baseDamage: 10,
    nodes: [
      { id: "dagger_shadow_stab", label: "Shadow Stab", rank: 1, animKey: "sword_attack_a", effects: ["fx.ranger.camouflage"], power: 4, cost: {"stamina":6}, damageType: "physical", description: "Single stab, builds Mark", hotbarSlot: 1, slotKind: "primary" },
      { id: "dagger_chain_slash", label: "Chain Slash", rank: 1, animKey: "sword_dash_attack", effects: ["fx.ranger.camouflage"], cooldown: 3, power: 3.5, cost: {"stamina":9}, damageType: "physical", description: "Rapid burst combo", hotbarSlot: 2, slotKind: "primary" },
      { id: "dagger_phantom_dash", label: "Phantom Dash", rank: 2, animKey: "marvel_stealth", effects: ["fx.ranger.camouflage"], cooldown: 8, power: 4.5, cost: {"stamina":12}, damageType: "physical", description: "Dash through enemies", hotbarSlot: 3, slotKind: "secondary" },
      { id: "dagger_assassin_focus", label: "Assassin\'s Focus", rank: 2, animKey: "venom_attack_b", effects: ["fx.ranger.camouflage"], cooldown: 15, power: 0.5, cost: {"stamina":15}, damageType: "physical", description: "+Attack speed buff", hotbarSlot: 4, slotKind: "secondary" },
      { id: "dagger_shadow_strike", label: "Shadow Strike", rank: 3, animKey: "unarmed_spin", effects: ["fx.ranger.camouflage"], cooldown: 10, power: 5.5, cost: {"stamina":18}, damageType: "physical", description: "AoE silence attack", hotbarSlot: 5, slotKind: "ability" },
      { id: "dagger_deathgiver", label: "Deathgiver\'s Fatal", rank: 3, animKey: "sword_attack_b", effects: ["fx.ranger.camouflage"], cooldown: 50, power: 20, cost: {"stamina":21}, damageType: "physical", description: "Execute low HP targets", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "STAFF",
    type: "sword" as never,
    label: "Staff",
    baseDamage: 22,
    nodes: [
      { id: "staff_fire_bolt", label: "Fire Bolt", rank: 1, animKey: "magic_cast", effects: ["fx.mage.firebolt"], power: 2.27, cost: {"mana":10}, damageType: "magical", description: "Single-target, builds Burn stack", hotbarSlot: 1, slotKind: "primary" },
      { id: "staff_frost_bolt", label: "Frost Bolt", rank: 1, animKey: "magic_cast", effects: ["fx.mage.firebolt"], power: 2.05, cost: {"mana":14}, damageType: "magical", description: "Single-target, builds Chill", hotbarSlot: 2, slotKind: "primary" },
      { id: "staff_flame_wave", label: "Flame Wave", rank: 2, animKey: "venom_symbiote", effects: ["fx.mage.firebolt"], cooldown: 8, power: 2.73, cost: {"mana":18}, damageType: "magical", description: "Cone AoE DoT", hotbarSlot: 3, slotKind: "secondary" },
      { id: "staff_ice_nova", label: "Ice Nova", rank: 2, animKey: "venom_shackle", effects: ["fx.mage.firebolt"], cooldown: 10, power: 2.5, cost: {"mana":22}, damageType: "magical", description: "AoE slow around caster", hotbarSlot: 4, slotKind: "secondary" },
      { id: "staff_meteor_strike", label: "Meteor Strike", rank: 3, animKey: "venom_tentacles_a", effects: ["fx.mage.firebolt"], cooldown: 18, power: 6.82, cost: {"mana":26}, damageType: "magical", description: "Delayed massive burst", hotbarSlot: 5, slotKind: "ability" },
      { id: "staff_hellstorm", label: "Hellstorm", rank: 3, animKey: "run_jump_attack", effects: ["fx.mage.firebolt"], cooldown: 50, power: 11.36, cost: {"mana":30}, damageType: "magical", description: "Large AoE DoT", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "HAMMER",
    type: "sword" as never,
    label: "Hammer",
    baseDamage: 30,
    nodes: [
      { id: "hammer_earthshatter", label: "Earthshatter", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.ground_slam"], power: 1.83, cost: {"stamina":6}, damageType: "physical", description: "AoE, applies Slow", hotbarSlot: 1, slotKind: "primary" },
      { id: "hammer_skullbash", label: "Skullbash", rank: 1, animKey: "sword_combo_finisher", effects: ["fx.warrior.ground_slam"], cooldown: 2, power: 2, cost: {"stamina":9}, damageType: "physical", description: "Single target slow", hotbarSlot: 2, slotKind: "primary" },
      { id: "hammer_thunderous_charge", label: "Thunderous Charge", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.ground_slam"], cooldown: 10, power: 1.5, cost: {"stamina":12}, damageType: "physical", description: "Charge stun", hotbarSlot: 3, slotKind: "secondary" },
      { id: "hammer_quake_strike", label: "Quake Strike", rank: 2, animKey: "sword_block", effects: ["fx.warrior.ground_slam"], cooldown: 12, power: 2.33, cost: {"stamina":15}, damageType: "physical", description: "Knockup AoE", hotbarSlot: 4, slotKind: "secondary" },
      { id: "hammer_shockwave", label: "Shockwave", rank: 3, animKey: "unarmed_spin", effects: ["fx.warrior.ground_slam"], cooldown: 12, power: 1.83, cost: {"stamina":18}, damageType: "physical", description: "Knockback AoE", hotbarSlot: 5, slotKind: "ability" },
      { id: "hammer_seismic_slam", label: "Seismic Slam", rank: 3, animKey: "run_jump_attack", effects: ["fx.warrior.ground_slam"], cooldown: 55, power: 7.33, cost: {"stamina":21}, damageType: "physical", description: "Large stun AoE", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "SHIELD",
    type: "sword" as never,
    label: "Shield (Off-Hand)",
    baseDamage: 12,
    nodes: [
      { id: "shield_bulwark_bash", label: "Bulwark Bash", rank: 1, animKey: "shield_bash", effects: ["fx.warrior.cleave"], cooldown: 6, power: 1, cost: {"stamina":6}, damageType: "physical", description: "Stagger with the shield face.", hotbarSlot: 1, slotKind: "primary" },
      { id: "shield_iron_wall", label: "Iron Wall", rank: 1, animKey: "sword_block", effects: ["fx.warrior.cleave"], cooldown: 12, power: 0.5, cost: {"stamina":9}, damageType: "physical", description: "Raise guard — damage reduction.", hotbarSlot: 2, slotKind: "primary" },
      { id: "shield_counter", label: "Shield Counter", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 8, power: 2, cost: {"stamina":12}, damageType: "physical", description: "Block then riposte.", hotbarSlot: 3, slotKind: "secondary" },
      { id: "shield_charge", label: "Shield Charge", rank: 2, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], cooldown: 10, power: 1.5, cost: {"stamina":15}, damageType: "physical", description: "Shoulder charge through enemies.", hotbarSlot: 4, slotKind: "secondary" },
      { id: "shield_aegis", label: "Aegis Slam", rank: 3, animKey: "shield_bash", effects: ["fx.warrior.cleave"], cooldown: 14, power: 2.5, cost: {"stamina":18}, damageType: "physical", description: "AoE shield slam — signature.", hotbarSlot: 5, slotKind: "ability" },
      { id: "shield_last_stand", label: "Last Stand", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 45, power: 0.5, cost: {"stamina":21}, damageType: "physical", description: "Ultimate defensive bulwark.", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "GREATSWORD",
    type: "sword" as never,
    label: "Greatsword",
    baseDamage: 28,
    nodes: [
      { id: "gs_cleave", label: "Cleaving Strike", rank: 1, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], power: 1.96, cost: {"stamina":6}, damageType: "physical", description: "Wide arc slash hitting all in front", hotbarSlot: 1, slotKind: "primary" },
      { id: "gs_overhead", label: "Overhead Slash", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], cooldown: 3, power: 2.86, cost: {"stamina":9}, damageType: "physical", description: "Slow powerful downward strike", hotbarSlot: 2, slotKind: "primary" },
      { id: "gs_whirlwind", label: "Whirlwind Slash", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 8, power: 2.32, cost: {"stamina":12}, damageType: "physical", description: "360° spin dealing AoE damage", hotbarSlot: 3, slotKind: "secondary" },
      { id: "gs_impale", label: "Impaling Thrust", rank: 2, animKey: "sword_block", effects: ["fx.warrior.cleave"], cooldown: 10, power: 2.5, cost: {"stamina":15}, damageType: "physical", description: "Lunge forward, pin target", hotbarSlot: 4, slotKind: "secondary" },
      { id: "gs_sunder", label: "Sundering Strike", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 10, power: 2.68, cost: {"stamina":18}, damageType: "physical", description: "Break target armor permanently", hotbarSlot: 5, slotKind: "ability" },
      { id: "gs_apocalypse", label: "Apocalypse Edge", rank: 3, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 55, power: 7.86, cost: {"stamina":21}, damageType: "physical", description: "Massive AoE ground slam with shockwave", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "GREATAXE",
    type: "sword" as never,
    label: "Greataxe",
    baseDamage: 30,
    nodes: [
      { id: "ga_brutal", label: "Brutal Chop", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], power: 2, cost: {"stamina":6}, damageType: "physical", description: "Slow powerful cleave with bleed", hotbarSlot: 1, slotKind: "primary" },
      { id: "ga_rending", label: "Rending Swing", rank: 1, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 2, power: 1.83, cost: {"stamina":9}, damageType: "physical", description: "Wide arc, amplifies existing bleeds", hotbarSlot: 2, slotKind: "primary" },
      { id: "ga_primal_rage", label: "Primal Rage", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 20, power: 0.5, cost: {"stamina":12}, damageType: "physical", description: "Enter rage, +40% damage, take 15% more", hotbarSlot: 3, slotKind: "secondary" },
      { id: "ga_berserker_charge", label: "Berserker Charge", rank: 2, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], cooldown: 12, power: 2.33, cost: {"stamina":15}, damageType: "physical", description: "Unstoppable charge, cleave on arrival", hotbarSlot: 4, slotKind: "secondary" },
      { id: "ga_earthshaker", label: "Earthshaker", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 12, power: 2.67, cost: {"stamina":18}, damageType: "physical", description: "Ground slam creating quake line", hotbarSlot: 5, slotKind: "ability" },
      { id: "ga_ragnarok", label: "Ragnarok Cleave", rank: 3, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 55, power: 8, cost: {"stamina":21}, damageType: "physical", description: "Massive 360° spin into ground slam", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "SPEAR",
    type: "sword" as never,
    label: "Spear",
    baseDamage: 16,
    nodes: [
      { id: "spear_thrust", label: "Quick Thrust", rank: 1, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], power: 2.5, cost: {"stamina":6}, damageType: "physical", description: "Fast jab with extended reach", hotbarSlot: 1, slotKind: "primary" },
      { id: "spear_lunge", label: "Piercing Lunge", rank: 1, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], cooldown: 3, power: 3.44, cost: {"stamina":9}, damageType: "physical", description: "Lunge forward with armor-piercing stab", hotbarSlot: 2, slotKind: "primary" },
      { id: "spear_javelin", label: "Javelin Throw", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 8, power: 4.06, cost: {"stamina":12}, damageType: "physical", description: "Hurl spear as ranged projectile", hotbarSlot: 3, slotKind: "secondary" },
      { id: "spear_vault", label: "Vaulting Strike", rank: 2, animKey: "sword_block", effects: ["fx.warrior.cleave"], cooldown: 10, power: 4.38, cost: {"stamina":15}, damageType: "physical", description: "Pole-vault over, strike from above", hotbarSlot: 4, slotKind: "secondary" },
      { id: "spear_dragon", label: "Dragon Strike", rank: 3, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 14, power: 6.25, cost: {"stamina":18}, damageType: "physical", description: "Charged thrust with fire damage", hotbarSlot: 5, slotKind: "ability" },
      { id: "spear_storm", label: "Storm of Spears", rank: 3, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 50, power: 12.5, cost: {"stamina":21}, damageType: "physical", description: "Rain spectral spears on area", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "TOME",
    type: "sword" as never,
    label: "Tome (Off-Hand Relic)",
    baseDamage: 20,
    nodes: [
      { id: "tome_arcane_page", label: "Arcane Page", rank: 1, animKey: "magic_cast", effects: ["fx.mage.frost_nova"], power: 1.4, cost: {"mana":10}, damageType: "magical", description: "Flip a page of destructive runes.", hotbarSlot: 1, slotKind: "primary" },
      { id: "tome_frost_chapter", label: "Frost Chapter", rank: 1, animKey: "venom_symbiote", effects: ["fx.mage.frost_nova"], cooldown: 8, power: 1.8, cost: {"mana":14}, damageType: "magical", description: "Ice wave from the tome.", hotbarSlot: 2, slotKind: "primary" },
      { id: "tome_void_verse", label: "Void Verse", rank: 2, animKey: "venom_shackle", effects: ["fx.mage.frost_nova"], cooldown: 6, power: 1.6, cost: {"mana":18}, damageType: "magical", description: "Shadow bolt from forbidden text.", hotbarSlot: 3, slotKind: "secondary" },
      { id: "tome_healing_hymn", label: "Healing Hymn", rank: 2, animKey: "run_jump_attack", effects: ["fx.mage.frost_nova"], cooldown: 14, power: 0.5, cost: {"mana":22}, damageType: "magical", description: "Radiant restoration chant.", hotbarSlot: 4, slotKind: "secondary" },
      { id: "tome_chain_sigil", label: "Chain Sigil", rank: 3, animKey: "venom_tentacles_b", effects: ["fx.mage.frost_nova"], cooldown: 10, power: 2, cost: {"mana":26}, damageType: "magical", description: "Signature arcane chains.", hotbarSlot: 5, slotKind: "ability" },
      { id: "tome_apocalypse", label: "Apocalypse Litany", rank: 3, animKey: "magic_cast", effects: ["fx.mage.frost_nova"], cooldown: 55, power: 6, cost: {"mana":30}, damageType: "magical", description: "Ultimate tome devastation.", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "MACE",
    type: "sword" as never,
    label: "Mace",
    baseDamage: 26,
    nodes: [
      { id: "mace_holy_strike", label: "Holy Strike", rank: 1, animKey: "sword_attack_c", effects: ["fx.mage.arcane"], power: 1.73, cost: {"mana":10}, damageType: "magical", description: "Mace hit infused with holy energy", hotbarSlot: 1, slotKind: "primary" },
      { id: "mace_crushing", label: "Crushing Blow", rank: 1, animKey: "magic_cast", effects: ["fx.mage.arcane"], cooldown: 3, power: 2.31, cost: {"mana":14}, damageType: "magical", description: "Overhead smash, stuns briefly", hotbarSlot: 2, slotKind: "primary" },
      { id: "mace_sanctify", label: "Sanctify", rank: 2, animKey: "shield_bash", effects: ["fx.mage.arcane"], cooldown: 12, power: 0.5, cost: {"mana":18}, damageType: "magical", description: "Bless ground, heal allies in zone", hotbarSlot: 3, slotKind: "secondary" },
      { id: "mace_divine_rush", label: "Divine Rush", rank: 2, animKey: "sword_block", effects: ["fx.mage.arcane"], cooldown: 10, power: 1.92, cost: {"mana":22}, damageType: "magical", description: "Dash empowered with holy energy", hotbarSlot: 4, slotKind: "secondary" },
      { id: "mace_purify", label: "Purifying Light", rank: 3, animKey: "unarmed_spin", effects: ["fx.mage.arcane"], cooldown: 15, power: 0.5, cost: {"mana":26}, damageType: "magical", description: "Cleanse debuffs and heal burst", hotbarSlot: 5, slotKind: "ability" },
      { id: "mace_divine_wrath", label: "Divine Wrath", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.mage.arcane"], cooldown: 55, power: 7.69, cost: {"mana":30}, damageType: "magical", description: "Massive holy explosion", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "WAND",
    type: "sword" as never,
    label: "Wand",
    baseDamage: 18,
    nodes: [
      { id: "wand_missile", label: "Magic Missile", rank: 1, animKey: "magic_cast", effects: ["fx.mage.arcane"], power: 2.22, cost: {"mana":10}, damageType: "magical", description: "3 homing arcane bolts", hotbarSlot: 1, slotKind: "primary" },
      { id: "wand_pulse", label: "Arcane Pulse", rank: 1, animKey: "venom_symbiote", effects: ["fx.mage.arcane"], cooldown: 2, power: 3.06, cost: {"mana":14}, damageType: "magical", description: "Charged pulse with AoE splash", hotbarSlot: 2, slotKind: "primary" },
      { id: "wand_blink", label: "Blink", rank: 2, animKey: "venom_shackle", effects: ["fx.mage.arcane"], cooldown: 12, power: 0.5, cost: {"mana":18}, damageType: "magical", description: "Instant teleport to target location", hotbarSlot: 3, slotKind: "secondary" },
      { id: "wand_barrier", label: "Arcane Barrier", rank: 2, animKey: "venom_tentacles_a", effects: ["fx.mage.arcane"], cooldown: 18, power: 0.5, cost: {"mana":22}, damageType: "magical", description: "Create damage absorption shield", hotbarSlot: 4, slotKind: "secondary" },
      { id: "wand_gravity", label: "Gravity Well", rank: 3, animKey: "run_jump_attack", effects: ["fx.mage.arcane"], cooldown: 15, power: 3.33, cost: {"mana":26}, damageType: "magical", description: "Create vortex pulling enemies", hotbarSlot: 5, slotKind: "ability" },
      { id: "wand_meteor_shower", label: "Meteor Shower", rank: 3, animKey: "magic_cast", effects: ["fx.mage.arcane"], cooldown: 55, power: 13.89, cost: {"mana":30}, damageType: "magical", description: "Rain meteors on large area", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
  {
    apiId: "SCYTHE",
    type: "sword" as never,
    label: "Scythe",
    baseDamage: 24,
    nodes: [
      { id: "scythe_reap", label: "Reaping Slash", rank: 1, animKey: "venom_attack_a", effects: ["fx.ranger.camouflage"], power: 2.08, cost: {"mana":10}, damageType: "magical", description: "Wide sweeping arc, builds Soul stacks", hotbarSlot: 1, slotKind: "primary" },
      { id: "scythe_harvest", label: "Soul Harvest", rank: 1, animKey: "venom_attack_b", effects: ["fx.ranger.camouflage"], cooldown: 3, power: 2.92, cost: {"mana":14}, damageType: "magical", description: "Consume souls for burst damage", hotbarSlot: 2, slotKind: "primary" },
      { id: "scythe_shadow_step", label: "Shadow Step", rank: 2, animKey: "venom_tentacles_a", effects: ["fx.ranger.camouflage"], cooldown: 10, power: 1.67, cost: {"mana":18}, damageType: "magical", description: "Teleport behind target", hotbarSlot: 3, slotKind: "secondary" },
      { id: "scythe_life_drain", label: "Life Drain", rank: 2, animKey: "venom_symbiote", effects: ["fx.ranger.camouflage"], cooldown: 12, power: 3.33, cost: {"mana":22}, damageType: "magical", description: "Channeled drain, heals self", hotbarSlot: 4, slotKind: "secondary" },
      { id: "scythe_plague", label: "Plague Swarm", rank: 3, animKey: "venom_attack_c", effects: ["fx.ranger.camouflage"], cooldown: 16, power: 2.5, cost: {"mana":26}, damageType: "magical", description: "Release disease cloud, spreading DoT", hotbarSlot: 5, slotKind: "ability" },
      { id: "scythe_grim_reaper", label: "Grim Reaper", rank: 3, animKey: "unarmed_spin", effects: ["fx.ranger.camouflage"], cooldown: 55, power: 8.33, cost: {"mana":30}, damageType: "magical", description: "Transform into Death, AoE execute", hotbarSlot: 6, slotKind: "ultimate" },
    ],
  },
];

export const API_WEAPON_TREE_BY_ID: Record<ApiWeaponId, WeaponSkillTree> = Object.fromEntries(
  API_WEAPON_SKILL_TREES.map(({ apiId, ...tree }) => [apiId, tree]),
) as Record<ApiWeaponId, WeaponSkillTree>;

/** All 96 hotbar-bound weapon skills (flat index for VFX + AI). */
export const ALL_API_WEAPON_SKILLS: WeaponSkillNode[] = API_WEAPON_SKILL_TREES.flatMap((t) => t.nodes);
