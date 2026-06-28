// AUTO-GENERATED from weaponSkills.json v3.1.0 — 16 types × 6 hotbar skills.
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

/** Locomotion / stance pack each API weapon activates in /world. */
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
      { id: "sword_vengeful_slash", label: "Vengeful Slash", rank: 1, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], power: 2.5, cost: {"stamina":6}, damageType: "physical", description: "Single-target slash, builds 1 Grudge Mark stack, max 3" },
      { id: "sword_blood_rush", label: "Blood Rush", rank: 1, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], cooldown: 8, power: 1.94, cost: {"stamina":9}, damageType: "physical", description: "Dash forward 8m, AoE damage" },
      { id: "sword_heroic_cleave", label: "Heroic Cleave", rank: 2, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], cooldown: 6, power: 3.33, cost: {"stamina":12}, damageType: "physical", description: "Cone AoE clear" },
      { id: "sword_crimson_reprisal", label: "Crimson Reprisal", rank: 2, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 45, power: 8.33, cost: {"stamina":15}, damageType: "physical", description: "Large AoE slash, heals per enemy hit" },
      { id: "sword_lunging_strike", label: "Lunging Strike", rank: 3, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 2, power: 3.06, cost: {"stamina":18}, damageType: "physical", description: "Ranged thrust attack" },
      { id: "sword_fearful_swipe", label: "Fearful Swipe", rank: 3, animKey: "sword_block", effects: ["fx.warrior.cleave"], cooldown: 4, power: 2.22, cost: {"stamina":21}, damageType: "physical", description: "AoE fear attack" },
    ],
  },
  {
    apiId: "AXE",
    type: "sword" as never,
    label: "Axe",
    baseDamage: 24,
    nodes: [
      { id: "axe_rending_chop", label: "Rending Chop", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], power: 2.08, cost: {"stamina":6}, damageType: "physical", description: "Single target, applies Bleed stack" },
      { id: "axe_adrenaline_surge", label: "Adrenaline Surge", rank: 1, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], cooldown: 15, power: 0.5, cost: {"stamina":9}, damageType: "physical", description: "+Attack speed buff" },
      { id: "axe_carnage_spin", label: "Carnage Spin", rank: 2, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 12, power: 2.92, cost: {"stamina":12}, damageType: "physical", description: "360 AoE refresh bleed" },
      { id: "axe_apocalypse_cleave", label: "Apocalypse Cleave", rank: 2, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 50, power: 7.5, cost: {"stamina":15}, damageType: "physical", description: "Large knockback AoE" },
      { id: "axe_lunging_chop", label: "Lunging Chop", rank: 3, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 2, power: 2.29, cost: {"stamina":18}, damageType: "physical", description: "Extended range chop" },
      { id: "axe_ground_slam", label: "Ground Slam", rank: 3, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 4, power: 1.88, cost: {"stamina":21}, damageType: "physical", description: "AoE slow attack" },
    ],
  },
  {
    apiId: "BOW",
    type: "sword" as never,
    label: "Bow",
    baseDamage: 14,
    nodes: [
      { id: "bow_quick_shot", label: "Quick Shot", rank: 1, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], power: 3.21, cost: {"stamina":6}, damageType: "physical", description: "Basic arrow shot" },
      { id: "bow_multishot", label: "Multishot", rank: 1, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], cooldown: 8, power: 2.5, cost: {"stamina":9}, damageType: "physical", description: "Fire 3 arrows at once" },
      { id: "bow_bear_trap", label: "Bear Trap", rank: 2, animKey: "throw_overhand", effects: ["fx.ranger.piercing_shot"], cooldown: 15, power: 1.43, cost: {"stamina":12}, damageType: "physical", description: "Place trap that roots enemies" },
      { id: "bow_arrow_rain", label: "Arrow Rain", rank: 2, animKey: "marvel_melee", effects: ["fx.ranger.piercing_shot"], cooldown: 45, power: 10.71, cost: {"stamina":15}, damageType: "physical", description: "Rain arrows on large area" },
      { id: "bow_aimed_shot", label: "Aimed Shot", rank: 3, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], cooldown: 2, power: 5.71, cost: {"stamina":18}, damageType: "physical", description: "Charged precision shot" },
      { id: "bow_fire_arrow", label: "Fire Arrow", rank: 3, animKey: "unarmed_spin", effects: ["fx.ranger.piercing_shot"], cooldown: 10, power: 2.86, cost: {"stamina":21}, damageType: "physical", description: "Ignites target for DoT" },
    ],
  },
  {
    apiId: "CROSSBOW",
    type: "sword" as never,
    label: "Crossbow",
    baseDamage: 18,
    nodes: [
      { id: "xbow_heavy_bolt", label: "Heavy Bolt", rank: 1, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], power: 3.06, cost: {"stamina":6}, damageType: "physical", description: "Single shot, builds Mark" },
      { id: "xbow_knockback_bolt", label: "Knockback Bolt", rank: 1, animKey: "throw_overhand", effects: ["fx.ranger.piercing_shot"], cooldown: 8, power: 2.22, cost: {"stamina":9}, damageType: "physical", description: "Push enemy back" },
      { id: "xbow_barrage", label: "Barrage of Vengeance", rank: 2, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], cooldown: 15, power: 6.67, cost: {"stamina":12}, damageType: "physical", description: "Channeled 5 bolts" },
      { id: "xbow_sweeping_bolt", label: "Sweeping Bolt", rank: 2, animKey: "marvel_melee", effects: ["fx.ranger.piercing_shot"], cooldown: 50, power: 11.11, cost: {"stamina":15}, damageType: "physical", description: "Piercing AoE line" },
      { id: "xbow_rapid_fire", label: "Rapid Fire", rank: 3, animKey: "bow_shot", effects: ["fx.ranger.piercing_shot"], cooldown: 3, power: 1.67, cost: {"stamina":18}, damageType: "physical", description: "Quick successive shots" },
      { id: "xbow_explosive_round", label: "Explosive Round", rank: 3, animKey: "sword_attack_b", effects: ["fx.ranger.piercing_shot"], cooldown: 6, power: 2.78, cost: {"stamina":21}, damageType: "physical", description: "AoE explosion on hit" },
    ],
  },
  {
    apiId: "GUN",
    type: "sword" as never,
    label: "Gun",
    baseDamage: 20,
    nodes: [
      { id: "gun_grudge_shot", label: "Grudge Shot", rank: 1, animKey: "rifle_fire", effects: ["fx.ranger.piercing_shot"], power: 3, cost: {"stamina":6}, damageType: "physical", description: "Single shot, builds Powder Mark. Hitscan 30m range." },
      { id: "gun_explosive_round", label: "Explosive Round", rank: 1, animKey: "rifle_fire_2", effects: ["fx.ranger.piercing_shot"], cooldown: 8, power: 3.5, cost: {"stamina":9}, damageType: "physical", description: "Fire incendiary shell that explodes on impact" },
      { id: "gun_hellfire_barrage", label: "Hellfire Barrage", rank: 2, animKey: "rifle_reload", effects: ["fx.ranger.piercing_shot"], cooldown: 18, power: 5, cost: {"stamina":12}, damageType: "physical", description: "Unload entire magazine in sustained fire, AoE incendiary" },
      { id: "gun_demon_blast", label: "Demon Blast", rank: 2, animKey: "rifle_melee", effects: ["fx.ranger.piercing_shot"], cooldown: 55, power: 12.5, cost: {"stamina":15}, damageType: "physical", description: "Channel dark energy into the barrel, releasing a massive explosion that sends enemies flying" },
      { id: "gun_quick_reload", label: "Quick Reload", rank: 3, animKey: "rifle_fire", effects: ["fx.ranger.piercing_shot"], cooldown: 15, power: 0.5, cost: {"stamina":18}, damageType: "physical", description: "Rapidly cycle the chamber, +40% attack speed for 4s" },
      { id: "gun_smoke_shot", label: "Smoke Shot", rank: 3, animKey: "rifle_fire_2", effects: ["fx.ranger.piercing_shot"], cooldown: 12, power: 1.5, cost: {"stamina":21}, damageType: "physical", description: "Fire a flashbang round, blinding enemies in 4m" },
    ],
  },
  {
    apiId: "DAGGER",
    type: "sword" as never,
    label: "Dagger",
    baseDamage: 10,
    nodes: [
      { id: "dagger_shadow_stab", label: "Shadow Stab", rank: 1, animKey: "sword_attack_a", effects: ["fx.ranger.camouflage"], power: 4, cost: {"stamina":6}, damageType: "physical", description: "Single stab, builds Mark" },
      { id: "dagger_phantom_dash", label: "Phantom Dash", rank: 1, animKey: "sword_dash_attack", effects: ["fx.ranger.camouflage"], cooldown: 8, power: 4.5, cost: {"stamina":9}, damageType: "physical", description: "Dash through enemies" },
      { id: "dagger_vengeful_ambush", label: "Vengeful Ambush", rank: 2, animKey: "marvel_stealth", effects: ["fx.ranger.camouflage"], cooldown: 12, power: 8, cost: {"stamina":12}, damageType: "physical", description: "Teleport behind burst" },
      { id: "dagger_deathgiver", label: "Deathgiver\'s Fatal", rank: 2, animKey: "venom_attack_b", effects: ["fx.ranger.camouflage"], cooldown: 50, power: 20, cost: {"stamina":15}, damageType: "physical", description: "Execute low HP targets" },
      { id: "dagger_chain_slash", label: "Chain Slash", rank: 3, animKey: "unarmed_spin", effects: ["fx.ranger.camouflage"], cooldown: 3, power: 3.5, cost: {"stamina":18}, damageType: "physical", description: "Rapid burst combo" },
      { id: "dagger_poison_shiv", label: "Poison Shiv", rank: 3, animKey: "sword_attack_b", effects: ["fx.ranger.camouflage"], cooldown: 6, power: 2.5, cost: {"stamina":21}, damageType: "physical", description: "Apply DoT poison" },
    ],
  },
  {
    apiId: "STAFF",
    type: "sword" as never,
    label: "Staff",
    baseDamage: 22,
    nodes: [
      { id: "staff_fire_bolt", label: "Fire Bolt", rank: 1, animKey: "magic_cast", effects: ["fx.mage.firebolt"], power: 2.27, cost: {"mana":10}, damageType: "magical", description: "Single-target, builds Burn stack" },
      { id: "staff_flame_wave", label: "Flame Wave", rank: 1, animKey: "magic_cast", effects: ["fx.mage.firebolt"], cooldown: 8, power: 2.73, cost: {"mana":14}, damageType: "magical", description: "Cone AoE DoT" },
      { id: "staff_inferno_shield", label: "Inferno Shield", rank: 2, animKey: "venom_symbiote", effects: ["fx.mage.firebolt"], cooldown: 15, power: 0.5, cost: {"mana":18}, damageType: "magical", description: "Reflect damage" },
      { id: "staff_hellstorm", label: "Hellstorm", rank: 2, animKey: "venom_shackle", effects: ["fx.mage.firebolt"], cooldown: 50, power: 11.36, cost: {"mana":22}, damageType: "magical", description: "Large AoE DoT" },
      { id: "staff_frost_bolt", label: "Frost Bolt", rank: 3, animKey: "run_jump_attack", effects: ["fx.mage.firebolt"], power: 2.05, cost: {"mana":26}, damageType: "magical", description: "Single-target, builds Chill" },
      { id: "staff_holy_light", label: "Holy Light", rank: 3, animKey: "venom_tentacles_a", effects: ["fx.mage.firebolt"], cooldown: 2, power: 0.5, cost: {"mana":30}, damageType: "magical", description: "Heal single ally" },
    ],
  },
  {
    apiId: "HAMMER",
    type: "sword" as never,
    label: "Hammer",
    baseDamage: 30,
    nodes: [
      { id: "hammer_earthshatter", label: "Earthshatter", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.ground_slam"], power: 1.83, cost: {"stamina":6}, damageType: "physical", description: "AoE, applies Slow" },
      { id: "hammer_thunderous_charge", label: "Thunderous Charge", rank: 1, animKey: "sword_combo_finisher", effects: ["fx.warrior.ground_slam"], cooldown: 10, power: 1.5, cost: {"stamina":9}, damageType: "physical", description: "Charge stun" },
      { id: "hammer_cataclysm_blow", label: "Cataclysm Blow", rank: 2, animKey: "unarmed_spin", effects: ["fx.warrior.ground_slam"], cooldown: 15, power: 2.67, cost: {"stamina":12}, damageType: "physical", description: "AoE stun attack" },
      { id: "hammer_seismic_slam", label: "Seismic Slam", rank: 2, animKey: "run_jump_attack", effects: ["fx.warrior.ground_slam"], cooldown: 55, power: 7.33, cost: {"stamina":15}, damageType: "physical", description: "Large stun AoE" },
      { id: "hammer_skullbash", label: "Skullbash", rank: 3, animKey: "sword_attack_b", effects: ["fx.warrior.ground_slam"], cooldown: 2, power: 2, cost: {"stamina":18}, damageType: "physical", description: "Single target slow" },
      { id: "hammer_ground_pound", label: "Ground Pound", rank: 3, animKey: "sword_block", effects: ["fx.warrior.ground_slam"], cooldown: 4, power: 1.67, cost: {"stamina":21}, damageType: "physical", description: "Armor break attack" },
    ],
  },
  {
    apiId: "SHIELD",
    type: "sword" as never,
    label: "Shield (Off-Hand)",
    baseDamage: 12,
    nodes: [
      { id: "shield_bulwark_bash", label: "Bulwark Bash", rank: 1, animKey: "shield_bash", effects: ["fx.warrior.cleave"], cooldown: 6, power: 1, cost: {"stamina":6}, damageType: "physical", description: "Stagger with the shield face." },
      { id: "shield_iron_wall", label: "Iron Wall", rank: 1, animKey: "sword_block", effects: ["fx.warrior.cleave"], cooldown: 12, power: 0.5, cost: {"stamina":9}, damageType: "physical", description: "Raise guard — damage reduction." },
      { id: "shield_counter", label: "Shield Counter", rank: 2, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], cooldown: 8, power: 2, cost: {"stamina":12}, damageType: "physical", description: "Block then riposte." },
      { id: "shield_charge", label: "Shield Charge", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 10, power: 1.5, cost: {"stamina":15}, damageType: "physical", description: "Shoulder charge through enemies." },
      { id: "shield_aegis", label: "Aegis Slam", rank: 3, animKey: "shield_bash", effects: ["fx.warrior.cleave"], cooldown: 14, power: 2.5, cost: {"stamina":18}, damageType: "physical", description: "AoE shield slam." },
      { id: "shield_last_stand", label: "Last Stand", rank: 3, animKey: "sword_block", effects: ["fx.warrior.cleave"], cooldown: 45, power: 0.5, cost: {"stamina":21}, damageType: "physical", description: "Ultimate defensive bulwark." },
    ],
  },
  {
    apiId: "GREATSWORD",
    type: "sword" as never,
    label: "Greatsword",
    baseDamage: 28,
    nodes: [
      { id: "gs_cleave", label: "Cleaving Strike", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], power: 1.96, cost: {"stamina":6}, damageType: "physical", description: "Wide arc slash hitting all in front" },
      { id: "gs_whirlwind", label: "Whirlwind Slash", rank: 1, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 8, power: 2.32, cost: {"stamina":9}, damageType: "physical", description: "360° spin dealing AoE damage" },
      { id: "gs_bladestorm", label: "Blade Storm", rank: 2, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 15, power: 4.29, cost: {"stamina":12}, damageType: "physical", description: "Channeled rapid spin, 3s" },
      { id: "gs_apocalypse", label: "Apocalypse Edge", rank: 2, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 55, power: 7.86, cost: {"stamina":15}, damageType: "physical", description: "Massive AoE ground slam with shockwave" },
      { id: "gs_overhead", label: "Overhead Slash", rank: 3, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], cooldown: 3, power: 2.86, cost: {"stamina":18}, damageType: "physical", description: "Slow powerful downward strike" },
      { id: "gs_executioner", label: "Executioner\'s Swing", rank: 3, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 5, power: 2.5, cost: {"stamina":21}, damageType: "physical", description: "Massive hit, bonus on low HP targets" },
    ],
  },
  {
    apiId: "GREATAXE",
    type: "sword" as never,
    label: "Greataxe",
    baseDamage: 30,
    nodes: [
      { id: "ga_brutal", label: "Brutal Chop", rank: 1, animKey: "sword_attack_c", effects: ["fx.warrior.cleave"], power: 2, cost: {"stamina":6}, damageType: "physical", description: "Slow powerful cleave with bleed" },
      { id: "ga_primal_rage", label: "Primal Rage", rank: 1, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 20, power: 0.5, cost: {"stamina":9}, damageType: "physical", description: "Enter rage, +40% damage, take 15% more" },
      { id: "ga_devastate", label: "Devastate", rank: 2, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 12, power: 3.33, cost: {"stamina":12}, damageType: "physical", description: "3-hit combo finishing with slam" },
      { id: "ga_ragnarok", label: "Ragnarok Cleave", rank: 2, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 55, power: 8, cost: {"stamina":15}, damageType: "physical", description: "Massive 360° spin into ground slam" },
      { id: "ga_rending", label: "Rending Swing", rank: 3, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], cooldown: 2, power: 1.83, cost: {"stamina":18}, damageType: "physical", description: "Wide arc, amplifies existing bleeds" },
      { id: "ga_skull_split", label: "Skull Splitter", rank: 3, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 5, power: 2.83, cost: {"stamina":21}, damageType: "physical", description: "Overhead smash, ignores 50% armor" },
    ],
  },
  {
    apiId: "SPEAR",
    type: "sword" as never,
    label: "Spear",
    baseDamage: 16,
    nodes: [
      { id: "spear_thrust", label: "Quick Thrust", rank: 1, animKey: "sword_attack_b", effects: ["fx.warrior.cleave"], power: 2.5, cost: {"stamina":6}, damageType: "physical", description: "Fast jab with extended reach" },
      { id: "spear_javelin", label: "Javelin Throw", rank: 1, animKey: "sword_dash_attack", effects: ["fx.warrior.cleave"], cooldown: 8, power: 4.06, cost: {"stamina":9}, damageType: "physical", description: "Hurl spear as ranged projectile" },
      { id: "spear_impale", label: "Impale", rank: 2, animKey: "unarmed_spin", effects: ["fx.warrior.cleave"], cooldown: 10, power: 3.13, cost: {"stamina":12}, damageType: "physical", description: "Pin target, dealing DoT" },
      { id: "spear_storm", label: "Storm of Spears", rank: 2, animKey: "run_jump_attack", effects: ["fx.warrior.cleave"], cooldown: 50, power: 12.5, cost: {"stamina":15}, damageType: "physical", description: "Rain spectral spears on area" },
      { id: "spear_lunge", label: "Piercing Lunge", rank: 3, animKey: "sword_attack_a", effects: ["fx.warrior.cleave"], cooldown: 3, power: 3.44, cost: {"stamina":18}, damageType: "physical", description: "Lunge forward with armor-piercing stab" },
      { id: "spear_sweep", label: "Sweeping Stab", rank: 3, animKey: "sword_combo_finisher", effects: ["fx.warrior.cleave"], cooldown: 4, power: 2.81, cost: {"stamina":21}, damageType: "physical", description: "Low sweep knocking enemies off balance" },
    ],
  },
  {
    apiId: "TOME",
    type: "sword" as never,
    label: "Tome (Off-Hand Relic)",
    baseDamage: 20,
    nodes: [
      { id: "tome_arcane_page", label: "Arcane Page", rank: 1, animKey: "magic_cast", effects: ["fx.mage.frost_nova"], power: 1.4, cost: {"mana":10}, damageType: "magical", description: "Flip a page of destructive runes." },
      { id: "tome_frost_chapter", label: "Frost Chapter", rank: 1, animKey: "venom_symbiote", effects: ["fx.mage.frost_nova"], cooldown: 8, power: 1.8, cost: {"mana":14}, damageType: "magical", description: "Ice wave from the tome." },
      { id: "tome_void_verse", label: "Void Verse", rank: 2, animKey: "venom_shackle", effects: ["fx.mage.frost_nova"], cooldown: 6, power: 1.6, cost: {"mana":18}, damageType: "magical", description: "Shadow bolt from forbidden text." },
      { id: "tome_healing_hymn", label: "Healing Hymn", rank: 2, animKey: "magic_cast", effects: ["fx.mage.frost_nova"], cooldown: 14, power: 0.5, cost: {"mana":22}, damageType: "magical", description: "Radiant restoration chant." },
      { id: "tome_chain_sigil", label: "Chain Sigil", rank: 3, animKey: "run_jump_attack", effects: ["fx.mage.frost_nova"], cooldown: 10, power: 2, cost: {"mana":26}, damageType: "magical", description: "Arcane chains bind foes." },
      { id: "tome_apocalypse", label: "Apocalypse Litany", rank: 3, animKey: "venom_tentacles_b", effects: ["fx.mage.frost_nova"], cooldown: 55, power: 6, cost: {"mana":30}, damageType: "magical", description: "Ultimate tome devastation." },
    ],
  },
  {
    apiId: "MACE",
    type: "sword" as never,
    label: "Mace",
    baseDamage: 26,
    nodes: [
      { id: "mace_holy_strike", label: "Holy Strike", rank: 1, animKey: "sword_attack_c", effects: ["fx.mage.arcane"], power: 1.73, cost: {"mana":10}, damageType: "magical", description: "Mace hit infused with holy energy" },
      { id: "mace_sanctify", label: "Sanctify", rank: 1, animKey: "sword_combo_finisher", effects: ["fx.mage.arcane"], cooldown: 12, power: 0.5, cost: {"mana":14}, damageType: "magical", description: "Bless ground, heal allies in zone" },
      { id: "mace_smite", label: "Smite", rank: 2, animKey: "shield_bash", effects: ["fx.mage.arcane"], cooldown: 10, power: 3.08, cost: {"mana":18}, damageType: "magical", description: "Call down holy bolt on target" },
      { id: "mace_divine_wrath", label: "Divine Wrath", rank: 2, animKey: "unarmed_spin", effects: ["fx.mage.arcane"], cooldown: 55, power: 7.69, cost: {"mana":22}, damageType: "magical", description: "Massive holy explosion" },
      { id: "mace_crushing", label: "Crushing Blow", rank: 3, animKey: "sword_attack_b", effects: ["fx.mage.arcane"], cooldown: 3, power: 2.31, cost: {"mana":26}, damageType: "magical", description: "Overhead smash, stuns briefly" },
      { id: "mace_judgement", label: "Judgement Smite", rank: 3, animKey: "magic_cast", effects: ["fx.mage.arcane"], cooldown: 4, power: 2.12, cost: {"mana":30}, damageType: "magical", description: "Holy-empowered strike with splash" },
    ],
  },
  {
    apiId: "WAND",
    type: "sword" as never,
    label: "Wand",
    baseDamage: 18,
    nodes: [
      { id: "wand_missile", label: "Magic Missile", rank: 1, animKey: "magic_cast", effects: ["fx.mage.arcane"], power: 2.22, cost: {"mana":10}, damageType: "magical", description: "3 homing arcane bolts" },
      { id: "wand_blink", label: "Blink", rank: 1, animKey: "venom_symbiote", effects: ["fx.mage.arcane"], cooldown: 12, power: 0.5, cost: {"mana":14}, damageType: "magical", description: "Instant teleport to target location" },
      { id: "wand_chain", label: "Chain Lightning", rank: 2, animKey: "venom_shackle", effects: ["fx.mage.arcane"], cooldown: 10, power: 3.89, cost: {"mana":18}, damageType: "magical", description: "Lightning bouncing between enemies" },
      { id: "wand_meteor_shower", label: "Meteor Shower", rank: 2, animKey: "magic_cast", effects: ["fx.mage.arcane"], cooldown: 55, power: 13.89, cost: {"mana":22}, damageType: "magical", description: "Rain meteors on large area" },
      { id: "wand_pulse", label: "Arcane Pulse", rank: 3, animKey: "venom_tentacles_a", effects: ["fx.mage.arcane"], cooldown: 2, power: 3.06, cost: {"mana":26}, damageType: "magical", description: "Charged pulse with AoE splash" },
      { id: "wand_void_bolt", label: "Void Bolt", rank: 3, animKey: "run_jump_attack", effects: ["fx.mage.arcane"], cooldown: 6, power: 2.78, cost: {"mana":30}, damageType: "magical", description: "Shadow bolt that silences" },
    ],
  },
  {
    apiId: "SCYTHE",
    type: "sword" as never,
    label: "Scythe",
    baseDamage: 24,
    nodes: [
      { id: "scythe_reap", label: "Reaping Slash", rank: 1, animKey: "venom_attack_a", effects: ["fx.ranger.camouflage"], power: 2.08, cost: {"mana":10}, damageType: "magical", description: "Wide sweeping arc, builds Soul stacks" },
      { id: "scythe_shadow_step", label: "Shadow Step", rank: 1, animKey: "venom_attack_b", effects: ["fx.ranger.camouflage"], cooldown: 10, power: 1.67, cost: {"mana":14}, damageType: "magical", description: "Teleport behind target" },
      { id: "scythe_spiral", label: "Death Spiral", rank: 2, animKey: "venom_tentacles_a", effects: ["fx.ranger.camouflage"], cooldown: 14, power: 4.17, cost: {"mana":18}, damageType: "magical", description: "Spinning scythe AoE channel" },
      { id: "scythe_grim_reaper", label: "Grim Reaper", rank: 2, animKey: "venom_symbiote", effects: ["fx.ranger.camouflage"], cooldown: 55, power: 8.33, cost: {"mana":22}, damageType: "magical", description: "Transform into Death, AoE execute" },
      { id: "scythe_harvest", label: "Soul Harvest", rank: 3, animKey: "unarmed_spin", effects: ["fx.ranger.camouflage"], cooldown: 3, power: 2.92, cost: {"mana":26}, damageType: "magical", description: "Consume souls for burst damage" },
      { id: "scythe_embrace", label: "Death\'s Embrace", rank: 3, animKey: "venom_attack_c", effects: ["fx.ranger.camouflage"], cooldown: 5, power: 2.71, cost: {"mana":30}, damageType: "magical", description: "Pull target in, heavy hit" },
    ],
  },
];

export const API_WEAPON_TREE_BY_ID: Record<ApiWeaponId, WeaponSkillTree> = Object.fromEntries(
  API_WEAPON_SKILL_TREES.map(({ apiId, ...tree }) => [apiId, tree]),
) as Record<ApiWeaponId, WeaponSkillTree>;

/** All 96 hotbar-bound weapon skills (flat index for VFX + AI). */
export const ALL_API_WEAPON_SKILLS: WeaponSkillNode[] = API_WEAPON_SKILL_TREES.flatMap((t) => t.nodes);
