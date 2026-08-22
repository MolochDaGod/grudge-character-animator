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
}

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
    description: "Mana Shield & Mobility — mana-based shield, Blink teleport, and portals.",
    tiers: [
      { lvl: 0, label: "Arcane Affinity", hint: "Automatic", auto: true, skills: [
        { n: "Mana Shield", i: "◈", d: "Passive shield based on mana %. Active: 15s massive crit/spell boost.", stats: { Mana: 20, CD: "30s", Duration: "15s", Range: "10y" } },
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
    description: "Flexible fighter — can spec tank, DPS, or paladin support.",
    tiers: [
      { lvl: 0, label: "Invincibility", hint: "Automatic", auto: true, skills: [
        { n: "Invulnerability", i: "⛨", d: "Temporary immunity (1–4s). Scales with trait level.", stats: { Mana: 30, CD: "60s", Duration: "1s", Range: "Self" } },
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
    description: "Dual specialization — ranged master or melee assassin with traps and mobility.",
    tiers: [
      { lvl: 0, label: "Hunter's Instinct", hint: "Automatic", auto: true, skills: [
        { n: "Precision", i: "◇", d: "Passive accuracy/crit bonus & movement speed in natural terrain.", stats: { Mana: 15, CD: "45s", Duration: "30s", "+Acc": "10%" } },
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
    description: "Shapeshifting: become different animal forms with unique stats and roles.",
    tiers: [
      { lvl: 0, label: "Primal Shift", hint: "Automatic", auto: true, skills: [
        { n: "Bear Form", i: "🐻", d: "Transform into WorgBear: massive HP/Defense, threat generation, damage reduction.", stats: { Mana: 25, CD: "30s", Duration: "60s", "+HP": "50%" } },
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
    description: "Holy and discipline — shields, mends, and penance. ObjectStore priest tree.",
    tiers: [
      { lvl: 0, label: "Atonement", hint: "Automatic", auto: true, skills: [
        { n: "Atonement", i: "✚", d: "Damage you deal returns as healing.", stats: { Passive: "Yes", Heal: "15%" } },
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
    description: "Arms and fury — overpower, charge, bladestorm. ObjectStore raider tree.",
    tiers: [
      { lvl: 0, label: "Riposte", hint: "Automatic", auto: true, skills: [
        { n: "Riposte Stance", i: "⚔", d: "Parry window after a swing.", stats: { Passive: "Yes", Parry: "+10%" } },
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
    description: "Outlaw kit — sinister strike, pistol shot, vanish. ObjectStore thief tree.",
    tiers: [
      { lvl: 0, label: "Between the Eyes", hint: "Automatic", auto: true, skills: [
        { n: "Between the Eyes", i: "◇", d: "Crit pistol shot. Finisher.", stats: { Mana: 10, CD: "8s", DMG: 22, Range: "12y" } },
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
    description: "Jade mist and crane — soothing mist, revival, celestial. ObjectStore verduror tree.",
    tiers: [
      { lvl: 0, label: "Jade Mist", hint: "Automatic", auto: true, skills: [
        { n: "Jade Mist Form", i: "☽", d: "Mistweaver stance. Ground mist ring.", stats: { Mana: 15, CD: "20s", Duration: "30s", AoE: "Yes" } },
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
