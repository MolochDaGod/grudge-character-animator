// ── Classes & class skill trees ───────────────────────────────────────────────
//
// The four GRUDGE Warlords classes and their tiered skill trees. These mirror the
// viewer's authored class selector (character-viewer/src/types/grudgeClasses.ts)
// 1:1 — same classes (mage / warrior / ranger / worge), same six progression
// tiers (levels 0/1/5/10/15/20), same skills, descriptions and stat bags. The lib
// can't import an artifact, so the authored data is duplicated here (the single
// source of truth shared between the viewer and the playable game). Keep the two
// in sync when skills change.
//
// Each class skill carries an optional stat bag + glyph (authored), the effect ids
// it fires (forward hook — empty until the effect system binds them) and an
// optional bound animation key (see animations.ts ANIM_BY_KEY).

import { metaForClassSkill } from "./classSkillMeta";
import { iconPathForClassSkill } from "./skillIcons";
import { toSlug } from "./ids";

/** Eight Warlords specs (Casting / ObjectStore). Four families × two specs. */
export type ClassId =
  | "warrior"
  | "raider"
  | "mage"
  | "priest"
  | "ranger"
  | "thief"
  | "worge"
  | "verduror";

/** Product family — kit preset / prefab / anim pack. */
export const CLASS_FAMILY: Record<ClassId, "warrior" | "mage" | "ranger" | "worge"> = {
  warrior: "warrior",
  raider: "warrior",
  mage: "mage",
  priest: "mage",
  ranger: "ranger",
  thief: "ranger",
  worge: "worge",
  verduror: "worge",
};

export const PRODUCT_CLASS_IDS: readonly ClassId[] = [
  "warrior",
  "raider",
  "mage",
  "priest",
  "ranger",
  "thief",
  "worge",
  "verduror",
];

export interface ClassSkillDef {
  id: string;
  label: string;
  /** Class skill effect ids fired when the skill triggers. */
  effects: string[];
  /** Animation key (animations.ts) played on cast. */
  animKey?: string;
  cooldown?: number;
  /** Glyph fallback from the authored selector. */
  icon?: string;
  /** Root-relative skill icon PNG (`/assets/skills/...`). */
  iconPath?: string;
  /** Loose authored stat bag (Mana / CD / DMG / Range / …). */
  stats?: Record<string, string | number>;
  description: string;
}

export interface ClassTier {
  /** Unlock level: 0 (auto) / 1 / 5 / 10 / 15 / 20. */
  level: number;
  label: string;
  /** How many skills the player picks from this tier (auto = all). */
  picks: number;
  /** Authored hint text, e.g. "Pick 1 of 2" / "Automatic". */
  hint?: string;
  auto?: boolean;
  skills: ClassSkillDef[];
}

export interface FoundryStarterItem {
  id: string;
  name: string;
  weaponType: string;
  slot: "main_hand" | "off_hand";
  iconUrl: string;
}

export interface FoundryClassKit {
  level0: { id: string; name: string; effect: string; slot: "F"; kind: "passive" | "form"; description: string };
  classItem: { id: string; label: string; weaponType: string; hotkey: "R"; hint: string };
  uniqueWeapon: { id: string; label: string; weaponType: string; hotkey: "1–5"; hint: string };
  startingKit: FoundryStarterItem[];
}

export interface ClassDef {
  id: ClassId;
  name: string;
  role: string;
  /** Theme color used by the UI. */
  color: string;
  /** Gear preset id this class maps onto in the viewer. */
  presetId: string;
  description: string;
  tiers: ClassTier[];
  kit: FoundryClassKit;
}


/** Canonical Foundry create kit — T0 items exist in master-items.json. L0 is F. Class item is R. */
export const CLASS_FOUNDRY_KIT: Record<ClassId, FoundryClassKit> = {
  warrior: {
    level0: { id: "w_l0_warbound", name: "Warbound", effect: "+4 Defense", slot: "F", kind: "passive", description: "Knight-line starter. Plate discipline and threat. F on the avatar." },
    classItem: { id: "shield", label: "Shield", weaponType: "SHIELD", hotkey: "R", hint: "Off-hand aegis. Tap R the selected art · hold R the radial." },
    uniqueWeapon: { id: "hands", label: "Hands", weaponType: "CLAW", hotkey: "1–5", hint: "Steel pair crafts Hands at the anvil — claw combat, not Worge forms." },
    startingKit: [
      { id: "t0-sword", name: "Training Sword", weaponType: "SWORD", slot: "main_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Sword_01.png" },
      { id: "t0_shield", name: "Training Shield", weaponType: "SHIELD", slot: "off_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/shield_01.png" },
    ],
  },
  raider: {
    level0: { id: "rd_l0_bloodbound", name: "Bloodbound", effect: "+4 Strength", slot: "F", kind: "passive", description: "Cleaver-line starter. Fury on the avatar (F)." },
    classItem: { id: "hands", label: "Hands", weaponType: "CLAW", hotkey: "R", hint: "Fist arts on R. Same unique weapon the steel pair crafts at the anvil." },
    uniqueWeapon: { id: "hands", label: "Hands", weaponType: "CLAW", hotkey: "1–5", hint: "Steel pair crafts Hands at the anvil — claw combat, not Worge forms." },
    startingKit: [
      { id: "t0-greataxe", name: "Training Greataxe", weaponType: "GREATAXE", slot: "main_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Axe_20.png" },
    ],
  },
  ranger: {
    level0: { id: "r_l0_log", name: "Trail Log", effect: "+3 Dexterity", slot: "F", kind: "passive", description: "Bow starter. Mark the trail. F on the avatar." },
    classItem: { id: "scythe", label: "Scythe", weaponType: "SCYTHE", hotkey: "R", hint: "Combat scythe arts on R. Harvest R still picks the flower tool." },
    uniqueWeapon: { id: "scythe", label: "Scythe", weaponType: "SCYTHE", hotkey: "1–5", hint: "Ranger and Thief craft the combat scythe at the engineer bench." },
    startingKit: [
      { id: "t0-bow", name: "Short Bow", weaponType: "BOW", slot: "main_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Bow_01.png" },
    ],
  },
  thief: {
    level0: { id: "t_l0_nightlog", name: "Night Log", effect: "+3 Agility", slot: "F", kind: "passive", description: "Knife-line starter. Edge on the avatar (F)." },
    classItem: { id: "scythe", label: "Scythe", weaponType: "SCYTHE", hotkey: "R", hint: "Combat scythe arts on R. Harvest R still picks the flower tool." },
    uniqueWeapon: { id: "scythe", label: "Scythe", weaponType: "SCYTHE", hotkey: "1–5", hint: "Ranger and Thief craft the combat scythe at the engineer bench." },
    startingKit: [
      { id: "t0-dagger", name: "Training Dagger", weaponType: "DAGGER", slot: "main_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Dagger_01.png" },
    ],
  },
  mage: {
    level0: { id: "m_l0_leyline", name: "Leyline", effect: "+6 Mana", slot: "F", kind: "passive", description: "Staff starter. Open a leyline for mana. F on the avatar." },
    classItem: { id: "tome", label: "Tome", weaponType: "TOME", hotkey: "R", hint: "Off-hand relic surge. Wand is the ley unique weapon." },
    uniqueWeapon: { id: "wand", label: "Wand", weaponType: "WAND", hotkey: "1–5", hint: "Mage and Priest bind the wand. Tome stays the class item on R." },
    startingKit: [
      { id: "t0-wand", name: "Apprentice Wand", weaponType: "WAND", slot: "main_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/staff_1.png" },
      { id: "t0-offhand-tome", name: "Novice Tome", weaponType: "TOME", slot: "off_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Book_1.png" },
    ],
  },
  priest: {
    level0: { id: "p_l0_dawnvow", name: "Dawn Vow", effect: "+6 Wisdom", slot: "F", kind: "passive", description: "Canticle starter. Faith on the avatar (F)." },
    classItem: { id: "tome", label: "Tome", weaponType: "TOME", hotkey: "R", hint: "Off-hand relic surge. Wand is the ley unique weapon." },
    uniqueWeapon: { id: "wand", label: "Wand", weaponType: "WAND", hotkey: "1–5", hint: "Mage and Priest bind the wand. Tome stays the class item on R." },
    startingKit: [
      { id: "t0_staff", name: "Gnarled Staff", weaponType: "STAFF", slot: "main_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/staff_1.png" },
      { id: "t0-offhand-tome", name: "Novice Tome", weaponType: "TOME", slot: "off_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Book_1.png" },
    ],
  },
  worge: {
    level0: { id: "wr_l0_bear", name: "Bear Form", effect: "+4 Vitality", slot: "F", kind: "form", description: "Worge starter. 1H+tome or nature/arcane staff. F on the avatar." },
    classItem: { id: "claw-form", label: "Claw form", weaponType: "CLAW", hotkey: "R", hint: "Animal forms crafted onto the claw. Grove mace is the unique weapon." },
    uniqueWeapon: { id: "mace", label: "Mace", weaponType: "MACE", hotkey: "1–5", hint: "Worge and Verduror craft the grove mace at the alchemy bowl." },
    startingKit: [
      { id: "t0-hammer1h", name: "Training Hammer", weaponType: "HAMMER", slot: "main_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Hammer_01.png" },
    ],
  },
  verduror: {
    level0: { id: "v_l0_groveroot", name: "Grove Root", effect: "+4 Wisdom", slot: "F", kind: "passive", description: "Grove starter. Mist on the avatar (F)." },
    classItem: { id: "mace", label: "Mace", weaponType: "MACE", hotkey: "R", hint: "Grove mace arts on R. Same unique weapon the grove pair crafts at alchemy." },
    uniqueWeapon: { id: "mace", label: "Mace", weaponType: "MACE", hotkey: "1–5", hint: "Worge and Verduror craft the grove mace at the alchemy bowl." },
    startingKit: [
      { id: "t0-hammer1h", name: "Training Hammer", weaponType: "HAMMER", slot: "main_hand", iconUrl: "https://assets.grudge-studio.com/game-assets/icons/pack/weapons/Hammer_01.png" },
    ],
  },
};

// ── Class skill effects ───────────────────────────────────────────────────────
// Placeholder VFX bindings keyed by id; the game's effect system resolves these
// to real shaders/particles later. Shared shape with EffectDef in index.ts.
export interface ClassEffectDef {
  id: string;
  label: string;
  kind: "particle" | "projectile" | "aura" | "impact" | "buff";
  color: string;
  classId: ClassId;
  description: string;
}

export const CLASS_EFFECTS: ClassEffectDef[] = [
  { id: "fx.mage.firebolt", label: "Firebolt", kind: "projectile", color: "#f97316", classId: "mage", description: "Hurled bolt of flame." },
  { id: "fx.mage.frost_nova", label: "Frost Nova", kind: "aura", color: "#38bdf8", classId: "mage", description: "Radial freezing burst." },
  { id: "fx.mage.arcane_shield", label: "Arcane Shield", kind: "buff", color: "#a855f7", classId: "mage", description: "Absorbing ward." },
  { id: "fx.warrior.cleave", label: "Cleave", kind: "impact", color: "#ef4444", classId: "warrior", description: "Wide sweeping strike." },
  { id: "fx.warrior.warcry", label: "War Cry", kind: "aura", color: "#eab308", classId: "warrior", description: "Rallying shout buff." },
  { id: "fx.warrior.ground_slam", label: "Ground Slam", kind: "impact", color: "#a16207", classId: "warrior", description: "Shockwave on impact." },
  { id: "fx.ranger.piercing_shot", label: "Piercing Shot", kind: "projectile", color: "#10b981", classId: "ranger", description: "Armor-piercing arrow." },
  { id: "fx.ranger.volley", label: "Volley", kind: "projectile", color: "#22c55e", classId: "ranger", description: "Arrow rain over an area." },
  { id: "fx.ranger.camouflage", label: "Camouflage", kind: "buff", color: "#15803d", classId: "ranger", description: "Stealth concealment." },
  { id: "fx.worge.maul", label: "Maul", kind: "impact", color: "#f59e0b", classId: "worge", description: "Beast-form rending bite." },
  { id: "fx.worge.howl", label: "Howl", kind: "aura", color: "#d97706", classId: "worge", description: "Fear-inducing howl." },
  { id: "fx.worge.shapeshift", label: "Shapeshift", kind: "buff", color: "#b45309", classId: "worge", description: "Transform into worg form." },
  { id: "fx.priest.heal", label: "Heal Light", kind: "buff", color: "#fde68a", classId: "priest", description: "Holy restore." },
  { id: "fx.priest.ward", label: "Word Shield", kind: "aura", color: "#e5e7eb", classId: "priest", description: "Absorbing ward ring." },
  { id: "fx.raider.cleave", label: "Overpower", kind: "impact", color: "#f97316", classId: "raider", description: "Heavy melee impact." },
  { id: "fx.thief.shot", label: "Pistol Shot", kind: "projectile", color: "#64748b", classId: "thief", description: "Close-range shot." },
  { id: "fx.verduror.mist", label: "Jade Mist", kind: "aura", color: "#34d399", classId: "verduror", description: "Ground mist ring." },
];

export const CLASS_EFFECT_BY_ID: Record<string, ClassEffectDef> = Object.fromEntries(
  CLASS_EFFECTS.map((e) => [e.id, e]),
);

// ── Class trees (authored) ─────────────────────────────────────────────────────
// Raw authored tiers (auto tier => picks = skill count; otherwise explicit picks
// or 1). Mirrors the viewer's RAW_CLASSES so the two never drift apart.
interface RawSkill {
  n: string;
  i: string;
  d: string;
  stats: Record<string, string | number>;
}
interface RawTier {
  lvl: number;
  label: string;
  hint: string;
  auto?: boolean;
  picks?: number;
  skills: RawSkill[];
}
interface RawClass {
  id: ClassId;
  name: string;
  role: string;
  color: string;
  presetId: string;
  description: string;
  tiers: RawTier[];
}

const RAW_CLASSES: RawClass[] = [
  {
    id: "mage", name: "Mage", role: "Primary Healer · Magic DPS · Utility",
    color: "#8b5cf6", presetId: "mage",
    description: "Ley unique: Wand on 1–5. Tome class item on R. L0 Leyline on F.",
    tiers: [
      { lvl: 0, label: "Leyline", hint: "Automatic · F on avatar", auto: true, skills: [
        { n: "Leyline", i: "◈", d: "Staff starter. Open a leyline for mana. F on the avatar.", stats: { Mana: 6, Slot: "F", Passive: "Yes" } },
      ] },
      { lvl: 1, label: "Basic Arts", hint: "Pick 1 of 2", skills: [
        { n: "Magic Missile", i: "✶", d: "Multi-projectile damage. Fast, cheap, reliable.", stats: { Mana: 5, CD: "0.5s", DMG: 10, Range: "25y" } },
        { n: "Heal", i: "✚", d: "Direct single-target healing spell.", stats: { Mana: 15, CD: "8s", Duration: "3s", Range: "20y" } },
      ] },
      { lvl: 5, label: "Specialization", hint: "Pick 1 of 2", skills: [
        { n: "Fireball", i: "🔥", d: "AoE fire damage. Explodes on impact.", stats: { Mana: 20, CD: "6s", DMG: 25, AoE: "Yes" } },
        { n: "Greater Heal", i: "✦", d: "Powerful single-target heal with +50% healing power.", stats: { Mana: 30, CD: "12s", Duration: "5s", Range: "25y" } },
      ] },
      { lvl: 10, label: "Advanced Magic", hint: "Pick 1 of 3", skills: [
        { n: "Lightning Chain", i: "⚝", d: "Chains to up to 5 targets for multi-target damage.", stats: { Mana: 35, CD: "10s", DMG: 30, Range: "30y" } },
        { n: "Blink", i: "⚡", d: "10-yard directional teleport. Instant movement.", stats: { Mana: 20, CD: "15s", Range: "10y" } },
        { n: "Group Heal", i: "✧", d: "AoE heal for party. Restores nearby allies.", stats: { Mana: 40, CD: "20s", Duration: "5s", Range: "15y" } },
      ] },
      { lvl: 15, label: "Master Tier", hint: "Pick 1 of 2", skills: [
        { n: "Meteor", i: "☄", d: "Delayed massive AoE damage. Massive destruction.", stats: { Mana: 60, CD: "45s", DMG: 100, AoE: "Yes" } },
        { n: "Portal", i: "◉", d: "Place/connect portals for team teleportation.", stats: { Mana: 50, CD: "120s", Duration: "30s", Range: "10y" } },
      ] },
      { lvl: 20, label: "Legendary Magic", hint: "Pick 1 of 2", skills: [
        { n: "Archmage", i: "✪", d: "+40% Spell Power. Reduced costs & cooldowns. Ultimate power.", stats: { Mana: 80, CD: "180s", Duration: "30s", "+SP": "40%" } },
        { n: "Reality Tear", i: "✺", d: "Devastating line-of-effect reality-warping damage.", stats: { Mana: 90, CD: "150s", DMG: 180, AoE: "Line" } },
      ] },
    ],
  },
  {
    id: "warrior", name: "Warrior", role: "Tank · DPS · Paladin",
    color: "#ef4444", presetId: "warrior",
    description: "Steel unique: Hands. Shield class item on R. L0 Warbound on F. T0 sword + training shield.",
    tiers: [
      { lvl: 0, label: "Warbound", hint: "Automatic · F on avatar", auto: true, skills: [
        { n: "Warbound", i: "⛨", d: "Knight-line starter. Plate discipline and threat. F on the avatar.", stats: { Defense: 4, Slot: "F", Passive: "Yes" } },
      ] },
      { lvl: 1, label: "Combat Basics", hint: "Pick 1 of 2", skills: [
        { n: "Taunt", i: "❢", d: "Force enemies to target you. Threat generation.", stats: { Mana: 10, CD: "15s", Duration: "5s", Range: "10y" } },
        { n: "Quick Strike", i: "⚔", d: "Fast attack with +15% attack speed bonus.", stats: { Mana: 5, CD: "3s", DMG: 8, Range: "3y" } },
      ] },
      { lvl: 5, label: "Specialization", hint: "Pick 1 of 2", skills: [
        { n: "Damage Surge", i: "↑", d: "+25% damage for 5s. Temporary damage boost.", stats: { Mana: 15, CD: "20s", Duration: "5s", "+DMG": "25%" } },
        { n: "Guardian's Aura", i: "◎", d: "+15% party defense within range. Ally buff.", stats: { Mana: 20, CD: "45s", Duration: "30s", Range: "15y" } },
      ] },
      { lvl: 10, label: "Advanced Combat", hint: "Pick 1 of 3", skills: [
        { n: "Dual Wield", i: "✕", d: "Attack speed and multi-hit capability.", stats: { Passive: "Yes", "+AS": "20%", Hits: "2", Range: "3y" } },
        { n: "Shield Specialist", i: "✜", d: "Increases block chance and defense.", stats: { Passive: "Yes", Block: "+15%", Def: "+10%" } },
        { n: "Life Drain", i: "♡", d: "Damage heals you for 10% of damage dealt.", stats: { Mana: 15, CD: "15s", DMG: 20, Heal: "10%" } },
      ] },
      { lvl: 15, label: "Master Warrior", hint: "Pick 1 of 2", skills: [
        { n: "Execute", i: "⚒", d: "+50% damage vs enemies below 30% HP.", stats: { Mana: 25, CD: "20s", DMG: 40, Bonus: "+50% <30%" } },
        { n: "Double Strike", i: "✖", d: "Two consecutive attacks for 2× damage.", stats: { Mana: 12, CD: "8s", DMG: "15×2", Range: "3y" } },
      ] },
      { lvl: 20, label: "Legendary Warrior", hint: "Pick 1 of 2", skills: [
        { n: "Avatar Form", i: "✪", d: "All stats boosted + increased size. Ultimate transformation.", stats: { Mana: 50, CD: "120s", Duration: "15s", "+All": "30%" } },
        { n: "Perfect Counter", i: "◈", d: "Chance to fully counter incoming attacks and retaliate.", stats: { Passive: "Yes", Chance: "25%", Counter: "+100%" } },
      ] },
    ],
  },
  {
    id: "ranger", name: "Ranger", role: "Primary DPS · Utility · Off-Tank",
    color: "#22c55e", presetId: "ranger",
    description: "Trail unique: combat Scythe on R / 1–5. L0 Trail Log on F. T0 short bow.",
    tiers: [
      { lvl: 0, label: "Trail Log", hint: "Automatic · F on avatar", auto: true, skills: [
        { n: "Trail Log", i: "◇", d: "Bow starter. Mark the trail. F on the avatar.", stats: { Dexterity: 3, Slot: "F", Passive: "Yes" } },
      ] },
      { lvl: 1, label: "Basic Training", hint: "Pick 1 of 2", skills: [
        { n: "Power Shot", i: "➤", d: "High damage ranged attack. +25% ranged damage.", stats: { Mana: 5, CD: "0.5s", DMG: 15, Range: "30y" } },
        { n: "Stealth Strike", i: "✦", d: "Melee attack from stealth — guaranteed crit.", stats: { Mana: 10, CD: "10s", DMG: 20, Range: "3y" } },
      ] },
      { lvl: 3, label: "Nimble Fingers", hint: "Pick 1 of 3", skills: [
        { n: "Dire Wolf", i: "❖", d: "Tame a swift arcane wolf that hunts at your side.", stats: { Type: "Companion", Role: "Skirmisher" } },
        { n: "Great Ape", i: "❖", d: "Bond a hulking ape guardian to lumber beside you.", stats: { Type: "Companion", Role: "Bruiser" } },
        { n: "War Kangaroo", i: "❖", d: "Train a boxing kangaroo that bounds into the fray.", stats: { Type: "Companion", Role: "Brawler" } },
      ] },
      { lvl: 5, label: "Specialization", hint: "Pick 1 of 2", skills: [
        { n: "Multi Shot", i: "⋯", d: "Fire multiple arrows. Hits up to 3 targets.", stats: { Mana: 15, CD: "8s", DMG: 12, Targets: 3 } },
        { n: "Shadow Step", i: "➶", d: "Short-range teleport behind enemy. Instant reposition.", stats: { Mana: 12, CD: "12s", Duration: "3s", Range: "10y" } },
      ] },
      { lvl: 10, label: "Advanced Techniques", hint: "Pick 1 of 3", skills: [
        { n: "Explosive Shot", i: "✺", d: "AoE ranged damage. Explodes on impact.", stats: { Mana: 25, CD: "15s", DMG: 35, AoE: "Yes" } },
        { n: "Poison Blade", i: "☠", d: "Melee attacks apply a poison DoT.", stats: { Mana: 10, CD: "6s", DMG: 10, DoT: "Yes" } },
        { n: "Trap Mastery", i: "◈", d: "Deploy and upgrade multiple trap types.", stats: { Mana: 20, CD: "30s", Duration: "60s" } },
      ] },
      { lvl: 15, label: "Master Hunter", hint: "Pick 1 of 2", skills: [
        { n: "Rain of Arrows", i: "⇊", d: "Massive AoE ranged barrage.", stats: { Mana: 40, CD: "30s", DMG: 60, AoE: "Yes" } },
        { n: "Assassinate", i: "✖", d: "High-damage stealth execution. +200% stealth damage.", stats: { Mana: 30, CD: "25s", DMG: 50, Bonus: "+200% stealth" } },
      ] },
      { lvl: 20, label: "Legendary Skills", hint: "Pick 1 of 2", skills: [
        { n: "Storm of Arrows", i: "✪", d: "Ultimate ranged devastation. Massive AoE damage.", stats: { Mana: 60, CD: "60s", DMG: 120, AoE: "Yes" } },
        { n: "Shadow Master", i: "◆", d: "Enhanced stealth: multiple strikes, perma-stealth.", stats: { Mana: 50, CD: "120s", Duration: "20s" } },
      ] },
    ],
  },
  {
    id: "worge", name: "Worge", role: "Primary Tank · Burst DPS · Utility",
    color: "#f59e0b", presetId: "worge",
    description: "Grove unique: Mace. Claw-form class item on R. L0 Bear Form on F.",
    tiers: [
      { lvl: 0, label: "Bear Form", hint: "Automatic · F on avatar", auto: true, skills: [
        { n: "Bear Form", i: "🐻", d: "Worge starter. 1H+tome or nature/arcane staff. F on the avatar.", stats: { Vitality: 4, Health: 20, Slot: "F", Form: "bear" } },
      ] },
      { lvl: 1, label: "Pack Instincts", hint: "Pick 1 of 2", skills: [
        { n: "Howl", i: "♪", d: "AoE fear + debuff enemies around you.", stats: { Mana: 15, CD: "20s", Duration: "3s", Range: "10y" } },
        { n: "Pack Hunt", i: "◉", d: "Damage bonus when near allied units.", stats: { Mana: 15, CD: "25s", Duration: "20s", "+DMG": "20%" } },
      ] },
      { lvl: 5, label: "Primal Mastery", hint: "Pick 1 of 2", skills: [
        { n: "Feral Rage", i: "✱", d: "+25% attack speed for duration.", stats: { Mana: 20, CD: "30s", Duration: "10s", "+AS": "25%" } },
        { n: "Alpha Call", i: "✦", d: "Summon 2 temporary wolf allies.", stats: { Mana: 30, CD: "60s", Duration: "30s", Summons: 2 } },
      ] },
      { lvl: 10, label: "Advanced", hint: "Pick 1 of 3", skills: [
        { n: "Alpha Bear", i: "✜", d: "AoE taunt + tanking buffs while in Bear form.", stats: { Mana: 25, CD: "30s", Duration: "10s", Range: "15y" } },
        { n: "Raptor Form", i: "🦖", d: "Stealth DPS form. Crit strike bonus.", stats: { Mana: 25, CD: "30s", Duration: "45s" } },
        { n: "Blood Frenzy", i: "♥", d: "Damage increases as health decreases.", stats: { Mana: 20, CD: "45s", Duration: "15s", "+DMG": "50% lowHP" } },
      ] },
      { lvl: 15, label: "Apex Predator", hint: "Pick 1 of 2", skills: [
        { n: "Apex Predator", i: "◆", d: "Enhanced tracking. +30% damage vs wounded targets.", stats: { Mana: 35, CD: "60s", Duration: "20s", "+DMG": "30%" } },
        { n: "Primal Fury", i: "⚡", d: "+100% all stats, costs HP/s while active.", stats: { Mana: 40, CD: "90s", Duration: "10s", "+All": "100%" } },
      ] },
      { lvl: 20, label: "Legendary Choices", hint: "Pick 2 of 2", picks: 2, skills: [
        { n: "Worg Lord", i: "✪", d: "Ultimate tank form. Pack summoning + ultimate power.", stats: { Mana: 60, CD: "180s", Duration: "30s", "+HP": "+100%" } },
        { n: "Primal Avatar", i: "☽", d: "Colossal form: huge stat increase and fear aura.", stats: { Mana: 70, CD: "180s", Duration: "25s", "+Size": "Yes" } },
      ] },
    ],
  },
  {
    id: "priest", name: "Priest", role: "Healer · Absorb · Shadow",
    color: "#fde68a", presetId: "mage",
    description: "Ley unique: Wand. Tome class item on R. L0 Dawn Vow on F. T0 gnarled staff + novice tome.",
    tiers: [
      { lvl: 0, label: "Dawn Vow", hint: "Automatic · F on avatar", auto: true, skills: [
        { n: "Dawn Vow", i: "✚", d: "Canticle starter. Faith on the avatar (F).", stats: { Wisdom: 6, Slot: "F", Passive: "Yes" } },
      ] },
      { lvl: 1, label: "Holy Words", hint: "Pick 1 of 2", skills: [
        { n: "Smite", i: "✶", d: "Holy bolt. Fast, cheap.", stats: { Mana: 8, CD: "1s", DMG: 12, Range: "22y" } },
        { n: "Flash Mend", i: "✦", d: "Instant small heal.", stats: { Mana: 12, CD: "4s", Range: "20y" } },
      ] },
      { lvl: 5, label: "Wards", hint: "Pick 1 of 2", skills: [
        { n: "Word Shield", i: "⛨", d: "Absorb shield on an ally.", stats: { Mana: 18, CD: "8s", Duration: "8s" } },
        { n: "Purify", i: "✧", d: "Cleanse a debuff.", stats: { Mana: 14, CD: "10s" } },
      ] },
      { lvl: 10, label: "Discipline", hint: "Pick 1 of 3", skills: [
        { n: "Pain Reflect", i: "◎", d: "Return a portion of damage taken.", stats: { Mana: 20, CD: "18s", Duration: "6s" } },
        { n: "Mass Dispel", i: "◉", d: "Strip magic in a radius.", stats: { Mana: 28, CD: "24s", AoE: "Yes" } },
        { n: "Barrier Dome", i: "✜", d: "Party absorb dome. Ground indicator.", stats: { Mana: 35, CD: "40s", Duration: "8s", AoE: "Yes" } },
      ] },
      { lvl: 15, label: "Evangelism", hint: "Pick 1 of 2", skills: [
        { n: "Evangelism", i: "↑", d: "Atonement heals harder for a window.", stats: { Mana: 22, CD: "30s", Duration: "10s" } },
        { n: "Spirit Shell", i: "◈", d: "Heals become absorbs.", stats: { Mana: 30, CD: "45s", Duration: "8s" } },
      ] },
      { lvl: 20, label: "Legendary Faith", hint: "Pick 1 of 2", skills: [
        { n: "Rapture", i: "✪", d: "Shields critically absorb.", stats: { Mana: 50, CD: "90s", Duration: "12s" } },
        { n: "Penance", i: "✺", d: "Channeled holy bolts that heal or harm.", stats: { Mana: 40, CD: "20s", DMG: 40, Range: "25y" } },
      ] },
    ],
  },
  {
    id: "raider", name: "Raider", role: "Melee DPS · Execute",
    color: "#f97316", presetId: "warrior",
    description: "Steel unique: Hands on R. L0 Bloodbound on F. T0 training greataxe.",
    tiers: [
      { lvl: 0, label: "Bloodbound", hint: "Automatic · F on avatar", auto: true, skills: [
        { n: "Bloodbound", i: "⚔", d: "Cleaver-line starter. Fury on the avatar (F).", stats: { Strength: 4, Slot: "F", Passive: "Yes" } },
      ] },
      { lvl: 1, label: "Openers", hint: "Pick 1 of 2", skills: [
        { n: "Overpower", i: "⚒", d: "Heavy strike that cannot be blocked.", stats: { Mana: 8, CD: "4s", DMG: 18, Range: "3y" } },
        { n: "Rend", i: "♡", d: "Bleed on the target.", stats: { Mana: 6, CD: "6s", DoT: "Yes", Range: "3y" } },
      ] },
      { lvl: 5, label: "Control", hint: "Pick 1 of 2", skills: [
        { n: "Sweeping Strikes", i: "✕", d: "Cleave extra target.", stats: { Mana: 12, CD: "12s", Duration: "6s" } },
        { n: "Iron Parry", i: "⛨", d: "Next melee hit is parried.", stats: { Mana: 10, CD: "14s" } },
      ] },
      { lvl: 10, label: "Arms", hint: "Pick 1 of 3", skills: [
        { n: "Mortal Strike", i: "✖", d: "Wounding blow. Healing reduced.", stats: { Mana: 16, CD: "8s", DMG: 28, Range: "3y" } },
        { n: "Charge", i: "⚡", d: "Gap close + stun.", stats: { Mana: 12, CD: "15s", Range: "10y" } },
        { n: "Colossus Smash", i: "⚒", d: "Armor smash. Ground slam.", stats: { Mana: 18, CD: "16s", DMG: 32, AoE: "Yes" } },
      ] },
      { lvl: 15, label: "Fury", hint: "Pick 1 of 2", skills: [
        { n: "Die by the Sword", i: "◈", d: "Parry and damage taken reduced.", stats: { Mana: 20, CD: "40s", Duration: "8s" } },
        { n: "Bladestorm", i: "✺", d: "Spinning AoE. Ground ring.", stats: { Mana: 28, CD: "45s", DMG: 50, AoE: "Yes" } },
      ] },
      { lvl: 20, label: "Legendary Raid", hint: "Pick 1 of 2", skills: [
        { n: "Recklessness", i: "✪", d: "Crit window. All-in.", stats: { Mana: 40, CD: "90s", Duration: "12s", "+Crit": "30%" } },
        { n: "Last Stand", i: "◎", d: "Temporary max health.", stats: { Mana: 35, CD: "120s", Duration: "8s", "+HP": "30%" } },
      ] },
    ],
  },
  {
    id: "thief", name: "Thief", role: "Melee · Pistol · Stealth",
    color: "#64748b", presetId: "ranger",
    description: "Trail unique: combat Scythe on R. L0 Night Log on F. T0 training dagger.",
    tiers: [
      { lvl: 0, label: "Night Log", hint: "Automatic · F on avatar", auto: true, skills: [
        { n: "Night Log", i: "◇", d: "Knife-line starter. Edge on the avatar (F).", stats: { Agility: 3, Slot: "F", Passive: "Yes" } },
      ] },
      { lvl: 1, label: "Outlaw Basics", hint: "Pick 1 of 2", skills: [
        { n: "Sinister Strike", i: "⚔", d: "Combo builder melee.", stats: { Mana: 5, CD: "1s", DMG: 10, Range: "2y" } },
        { n: "Pistol Shot", i: "➤", d: "Slowing shot.", stats: { Mana: 6, CD: "3s", DMG: 12, Range: "14y" } },
      ] },
      { lvl: 5, label: "Mobility", hint: "Pick 1 of 2", skills: [
        { n: "Blade Flurry", i: "✕", d: "Cleave while moving.", stats: { Mana: 14, CD: "12s", Duration: "8s", AoE: "Yes" } },
        { n: "Grappling Hook", i: "➶", d: "Dash to a point.", stats: { Mana: 10, CD: "16s", Range: "12y" } },
      ] },
      { lvl: 10, label: "Tricks", hint: "Pick 1 of 3", skills: [
        { n: "Roll the Bones", i: "◉", d: "Random combat buff.", stats: { Mana: 12, CD: "30s", Duration: "12s" } },
        { n: "Kidney Shot", i: "☠", d: "Stun finisher.", stats: { Mana: 14, CD: "20s", Duration: "3s", Range: "2y" } },
        { n: "Smoke Bomb", i: "◈", d: "Ground smoke. Breaks line.", stats: { Mana: 16, CD: "30s", Duration: "5s", AoE: "Yes" } },
      ] },
      { lvl: 15, label: "Vanish", hint: "Pick 1 of 2", skills: [
        { n: "Adrenaline Rush", i: "↑", d: "Energy regen / attack speed.", stats: { Mana: 20, CD: "45s", Duration: "8s", "+AS": "30%" } },
        { n: "Vanish", i: "✦", d: "Stealth in combat.", stats: { Mana: 18, CD: "60s", Duration: "4s" } },
      ] },
      { lvl: 20, label: "Legendary Outlaw", hint: "Pick 1 of 2", skills: [
        { n: "Killing Spree", i: "✪", d: "Teleport flurry. Multi-hit.", stats: { Mana: 40, CD: "90s", DMG: 80, Range: "8y" } },
        { n: "Dreadblades", i: "◆", d: "Combo points on every hit.", stats: { Mana: 45, CD: "120s", Duration: "12s" } },
      ] },
    ],
  },
  {
    id: "verduror", name: "Verduror", role: "Mistweaver · Nature",
    color: "#34d399", presetId: "mage",
    description: "Grove unique: Mace on R. L0 Grove Root on F. T0 training hammer.",
    tiers: [
      { lvl: 0, label: "Grove Root", hint: "Automatic · F on avatar", auto: true, skills: [
        { n: "Grove Root", i: "☽", d: "Grove starter. Mist on the avatar (F).", stats: { Wisdom: 4, Slot: "F", Passive: "Yes" } },
      ] },
      { lvl: 1, label: "Breath", hint: "Pick 1 of 2", skills: [
        { n: "Soothing Mist", i: "✚", d: "Channeled heal.", stats: { Mana: 8, CD: "1s", Range: "20y" } },
        { n: "Crane Kick", i: "⚔", d: "Spinning kick. Melee AoE.", stats: { Mana: 10, CD: "6s", DMG: 14, AoE: "Yes" } },
      ] },
      { lvl: 5, label: "Envelop", hint: "Pick 1 of 2", skills: [
        { n: "Enveloping Mist", i: "✦", d: "HoT wrap.", stats: { Mana: 18, CD: "10s", Duration: "6s" } },
        { n: "Rising Sun Kick", i: "⚡", d: "Kick that marks for extra mist.", stats: { Mana: 12, CD: "8s", DMG: 20, Range: "3y" } },
      ] },
      { lvl: 10, label: "Chi", hint: "Pick 1 of 3", skills: [
        { n: "Chi-Ji Form", i: "✧", d: "Crane spirit companion.", stats: { Mana: 28, CD: "60s", Duration: "20s" } },
        { n: "Revival", i: "✪", d: "Mass resurrect / big party heal.", stats: { Mana: 50, CD: "90s", AoE: "Yes" } },
        { n: "Detox", i: "◈", d: "Dispel poison and magic.", stats: { Mana: 14, CD: "8s" } },
      ] },
      { lvl: 15, label: "Tea", hint: "Pick 1 of 2", skills: [
        { n: "Thunder Focus Tea", i: "↑", d: "Empower the next mist.", stats: { Mana: 16, CD: "30s" } },
        { n: "Essence Font", i: "◎", d: "Spinning HoT on nearby allies. Ground ring.", stats: { Mana: 32, CD: "20s", Duration: "8s", AoE: "Yes" } },
      ] },
      { lvl: 20, label: "Celestial", hint: "Pick 1 of 2", skills: [
        { n: "Celestial Form", i: "✺", d: "Jade serpent overlay. Heal amp.", stats: { Mana: 60, CD: "180s", Duration: "20s" } },
        { n: "Invoke Serpent", i: "◉", d: "Call the celestial serpent.", stats: { Mana: 55, CD: "150s", Duration: "15s" } },
      ] },
    ],
  },
];

export const CLASSES: ClassDef[] = RAW_CLASSES.map((c) => ({
  id: c.id,
  name: c.name,
  role: c.role,
  color: c.color,
  presetId: c.presetId,
  description: c.description,
  kit: CLASS_FOUNDRY_KIT[c.id],
  tiers: c.tiers.map((t) => ({
    level: t.lvl,
    label: t.label,
    hint: t.hint,
    auto: t.auto,
    picks: t.auto ? t.skills.length : t.picks ?? 1,
    skills: t.skills.map((s) => {
      const id = `${c.id}.${toSlug(s.n)}`;
      const meta = metaForClassSkill(id);
      return {
        id,
        label: s.n,
        icon: s.i,
        iconPath: iconPathForClassSkill(c.id, s.n) || undefined,
        description: s.d,
        stats: s.stats,
        animKey: meta?.animKey,
        effects: meta?.effects ?? [],
      };
    }),
  })),
}));

export const CLASS_BY_ID: Record<ClassId, ClassDef> = Object.fromEntries(
  CLASSES.map((c) => [c.id, c]),
) as Record<ClassId, ClassDef>;

export function classSkillById(id: string): ClassSkillDef | undefined {
  for (const c of CLASSES) {
    for (const t of c.tiers) {
      const s = t.skills.find((s) => s.id === id);
      if (s) return s;
    }
  }
  return undefined;
}

/** Stable digest of the authored class trees (drift detection across apps). */
export function classTreeDigest(): string {
  const rows: string[] = [];
  for (const c of RAW_CLASSES) {
    for (const t of c.tiers) {
      for (const s of t.skills) {
        rows.push(
          `${c.id}|${t.lvl}|${s.n}|${s.d}|${JSON.stringify(s.stats)}`,
        );
      }
    }
  }
  return rows.join("\n");
}
