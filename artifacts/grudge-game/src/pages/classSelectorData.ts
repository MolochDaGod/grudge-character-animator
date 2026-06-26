// Data for the GRUDGE Class Selector — ported verbatim from the user's
// authored `class-selector.html` design. This is the single source for the
// /classes selector page (intentionally self-contained, matching the upload).

export type ClassId = "mage" | "warrior" | "ranger" | "worge";

export type SkillStats = Record<string, string | number>;

export interface SkillDef {
  n: string;
  i: string;
  d: string;
  stats: SkillStats;
}

export interface TierDef {
  lvl: number;
  label: string;
  hint: string;
  auto?: boolean;
  picks?: number;
  skills: SkillDef[];
}

export interface ClassDef {
  name: string;
  role: string;
  desc: string;
  color: string;
  hero: string;
  tiers: TierDef[];
}

export interface RaceDef {
  name: string;
  img: string;
  blurb: string;
}

export const RACES: Record<string, RaceDef> = {
  elf: { name: "Elf", img: "https://i.imgur.com/rWEKVAw.png", blurb: "Agile & arcane-touched. +DEX, +INT." },
  human: { name: "Human", img: "https://i.imgur.com/qBSRLZG.png", blurb: "Balanced and versatile. +ALL." },
  dwarf: { name: "Dwarf", img: "https://i.imgur.com/6A4px2O.png", blurb: "Stoic and resilient. +VIT, +STR." },
  orc: { name: "Orc", img: "https://i.imgur.com/4PyTEN5.png", blurb: "Savage power. +STR, +END." },
  barbarian: { name: "Barbarian", img: "https://i.imgur.com/7WKJ8Bw.png", blurb: "Relentless fury. +STR, +LCK." },
  undead: { name: "Undead", img: "https://i.imgur.com/mPTojTj.png", blurb: "Deathless and cursed. +WIS, +END." },
};

export const PANEL_BG = "https://i.imgur.com/0SOCXgv.png";

export const CLASSES: Record<ClassId, ClassDef> = {
  mage: {
    name: "Mage Priest",
    role: "Primary Healer · Magic DPS · Utility",
    desc: "Mana Shield & Mobility — mana-based shield, Blink teleport, and portals.",
    color: "var(--c-mage)",
    hero: "https://i.imgur.com/vKQR4UT.png",
    tiers: [
      { lvl: 0, label: "Arcane Affinity", hint: "Automatic", auto: true, skills: [
        { n: "Mana Shield", i: "◈", d: "Passive shield based on mana %. Active: 15s massive crit/spell boost.", stats: { "Mana": 20, "CD": "30s", "Duration": "15s", "Range": "10y" } },
      ] },
      { lvl: 1, label: "Basic Arts", hint: "Pick 1 of 2", skills: [
        { n: "Magic Missile", i: "✶", d: "Multi-projectile damage. Fast, cheap, reliable.", stats: { "Mana": 5, "CD": "0.5s", "DMG": 10, "Range": "25y" } },
        { n: "Heal", i: "✚", d: "Direct single-target healing spell.", stats: { "Mana": 15, "CD": "8s", "Duration": "3s", "Range": "20y" } },
      ] },
      { lvl: 5, label: "Specialization", hint: "Pick 1 of 2", skills: [
        { n: "Fireball", i: "🔥", d: "AoE fire damage. Explodes on impact.", stats: { "Mana": 20, "CD": "6s", "DMG": 25, "AoE": "Yes" } },
        { n: "Greater Heal", i: "✦", d: "Powerful single-target heal with +50% healing power.", stats: { "Mana": 30, "CD": "12s", "Duration": "5s", "Range": "25y" } },
      ] },
      { lvl: 10, label: "Advanced Magic", hint: "Pick 1 of 3", skills: [
        { n: "Lightning Chain", i: "⚝", d: "Chains to up to 5 targets for multi-target damage.", stats: { "Mana": 35, "CD": "10s", "DMG": 30, "Range": "30y" } },
        { n: "Blink", i: "⚡", d: "10-yard directional teleport. Instant movement.", stats: { "Mana": 20, "CD": "15s", "Range": "10y" } },
        { n: "Group Heal", i: "✧", d: "AoE heal for party. Restores nearby allies.", stats: { "Mana": 40, "CD": "20s", "Duration": "5s", "Range": "15y" } },
      ] },
      { lvl: 15, label: "Master Tier", hint: "Pick 1 of 2", skills: [
        { n: "Meteor", i: "☄", d: "Delayed massive AoE damage. Massive destruction.", stats: { "Mana": 60, "CD": "45s", "DMG": 100, "AoE": "Yes" } },
        { n: "Portal", i: "◉", d: "Place/connect portals for team teleportation.", stats: { "Mana": 50, "CD": "120s", "Duration": "30s", "Range": "10y" } },
      ] },
      { lvl: 20, label: "Legendary Magic", hint: "Pick 1 of 2", skills: [
        { n: "Archmage", i: "✪", d: "+40% Spell Power. Reduced costs & cooldowns. Ultimate power.", stats: { "Mana": 80, "CD": "180s", "Duration": "30s", "+SP": "40%" } },
        { n: "Reality Tear", i: "✺", d: "Devastating line-of-effect reality-warping damage.", stats: { "Mana": 90, "CD": "150s", "DMG": 180, "AoE": "Line" } },
      ] },
    ],
  },

  warrior: {
    name: "Warrior",
    role: "Tank · DPS · Paladin",
    desc: "Flexible fighter — can spec tank, DPS, or paladin support.",
    color: "var(--c-warrior)",
    hero: "https://i.imgur.com/Wj2mUH2.png",
    tiers: [
      { lvl: 0, label: "Invincibility", hint: "Automatic", auto: true, skills: [
        { n: "Invulnerability", i: "⛨", d: "Temporary immunity (1–4s). Scales with trait level.", stats: { "Mana": 30, "CD": "60s", "Duration": "1s", "Range": "Self" } },
      ] },
      { lvl: 1, label: "Combat Basics", hint: "Pick 1 of 2", skills: [
        { n: "Taunt", i: "❢", d: "Force enemies to target you. Threat generation.", stats: { "Mana": 10, "CD": "15s", "Duration": "5s", "Range": "10y" } },
        { n: "Quick Strike", i: "⚔", d: "Fast attack with +15% attack speed bonus.", stats: { "Mana": 5, "CD": "3s", "DMG": 8, "Range": "3y" } },
      ] },
      { lvl: 5, label: "Specialization", hint: "Pick 1 of 2", skills: [
        { n: "Damage Surge", i: "↑", d: "+25% damage for 5s. Temporary damage boost.", stats: { "Mana": 15, "CD": "20s", "Duration": "5s", "+DMG": "25%" } },
        { n: "Guardian's Aura", i: "◎", d: "+15% party defense within range. Ally buff.", stats: { "Mana": 20, "CD": "45s", "Duration": "30s", "Range": "15y" } },
      ] },
      { lvl: 10, label: "Advanced Combat", hint: "Pick 1 of 3", skills: [
        { n: "Dual Wield", i: "✕", d: "Attack speed and multi-hit capability.", stats: { "Passive": "Yes", "+AS": "20%", "Hits": "2", "Range": "3y" } },
        { n: "Shield Specialist", i: "✜", d: "Increases block chance and defense.", stats: { "Passive": "Yes", "Block": "+15%", "Def": "+10%" } },
        { n: "Life Drain", i: "♡", d: "Damage heals you for 10% of damage dealt.", stats: { "Mana": 15, "CD": "15s", "DMG": 20, "Heal": "10%" } },
      ] },
      { lvl: 15, label: "Master Warrior", hint: "Pick 1 of 2", skills: [
        { n: "Execute", i: "⚒", d: "+50% damage vs enemies below 30% HP.", stats: { "Mana": 25, "CD": "20s", "DMG": 40, "Bonus": "+50% <30%" } },
        { n: "Double Strike", i: "✖", d: "Two consecutive attacks for 2× damage.", stats: { "Mana": 12, "CD": "8s", "DMG": "15×2", "Range": "3y" } },
      ] },
      { lvl: 20, label: "Legendary Warrior", hint: "Pick 1 of 2", skills: [
        { n: "Avatar Form", i: "✪", d: "All stats boosted + increased size. Ultimate transformation.", stats: { "Mana": 50, "CD": "120s", "Duration": "15s", "+All": "30%" } },
        { n: "Perfect Counter", i: "◈", d: "Chance to fully counter incoming attacks and retaliate.", stats: { "Passive": "Yes", "Chance": "25%", "Counter": "+100%" } },
      ] },
    ],
  },

  ranger: {
    name: "Ranger Scout",
    role: "Primary DPS · Utility · Off-Tank",
    desc: "Dual specialization — ranged master or melee assassin with traps and mobility.",
    color: "var(--c-ranger)",
    hero: "https://i.imgur.com/5A6e5kL.png",
    tiers: [
      { lvl: 0, label: "Hunter's Instinct", hint: "Automatic", auto: true, skills: [
        { n: "Precision", i: "◇", d: "Passive accuracy/crit bonus & movement speed in natural terrain.", stats: { "Mana": 15, "CD": "45s", "Duration": "30s", "+Acc": "10%" } },
      ] },
      { lvl: 1, label: "Basic Training", hint: "Pick 1 of 2", skills: [
        { n: "Power Shot", i: "➤", d: "High damage ranged attack. +25% ranged damage.", stats: { "Mana": 5, "CD": "0.5s", "DMG": 15, "Range": "30y" } },
        { n: "Stealth Strike", i: "✦", d: "Melee attack from stealth — guaranteed crit.", stats: { "Mana": 10, "CD": "10s", "DMG": 20, "Range": "3y" } },
      ] },
      { lvl: 3, label: "Nimble Fingers", hint: "Pick 1 of 3", skills: [
        { n: "Dire Wolf", i: "❖", d: "Tame a swift arcane wolf that hunts at your side.", stats: { "Type": "Companion", "Role": "Skirmisher" } },
        { n: "Great Ape", i: "❖", d: "Bond a hulking ape guardian to lumber beside you.", stats: { "Type": "Companion", "Role": "Bruiser" } },
        { n: "War Kangaroo", i: "❖", d: "Train a boxing kangaroo that bounds into the fray.", stats: { "Type": "Companion", "Role": "Brawler" } },
      ] },
      { lvl: 5, label: "Specialization", hint: "Pick 1 of 2", skills: [
        { n: "Multi Shot", i: "⋯", d: "Fire multiple arrows. Hits up to 3 targets.", stats: { "Mana": 15, "CD": "8s", "DMG": 12, "Targets": 3 } },
        { n: "Shadow Step", i: "➶", d: "Short-range teleport behind enemy. Instant reposition.", stats: { "Mana": 12, "CD": "12s", "Duration": "3s", "Range": "10y" } },
      ] },
      { lvl: 10, label: "Advanced Techniques", hint: "Pick 1 of 3", skills: [
        { n: "Explosive Shot", i: "✺", d: "AoE ranged damage. Explodes on impact.", stats: { "Mana": 25, "CD": "15s", "DMG": 35, "AoE": "Yes" } },
        { n: "Poison Blade", i: "☠", d: "Melee attacks apply a poison DoT.", stats: { "Mana": 10, "CD": "6s", "DMG": 10, "DoT": "Yes" } },
        { n: "Trap Mastery", i: "◈", d: "Deploy and upgrade multiple trap types.", stats: { "Mana": 20, "CD": "30s", "Duration": "60s" } },
      ] },
      { lvl: 15, label: "Master Hunter", hint: "Pick 1 of 2", skills: [
        { n: "Rain of Arrows", i: "⇊", d: "Massive AoE ranged barrage.", stats: { "Mana": 40, "CD": "30s", "DMG": 60, "AoE": "Yes" } },
        { n: "Assassinate", i: "✖", d: "High-damage stealth execution. +200% stealth damage.", stats: { "Mana": 30, "CD": "25s", "DMG": 50, "Bonus": "+200% stealth" } },
      ] },
      { lvl: 20, label: "Legendary Skills", hint: "Pick 1 of 2", skills: [
        { n: "Storm of Arrows", i: "✪", d: "Ultimate ranged devastation. Massive AoE damage.", stats: { "Mana": 60, "CD": "60s", "DMG": 120, "AoE": "Yes" } },
        { n: "Shadow Master", i: "◆", d: "Enhanced stealth: multiple strikes, perma-stealth.", stats: { "Mana": 50, "CD": "120s", "Duration": "20s" } },
      ] },
    ],
  },

  worge: {
    name: "Worg Shapeshifter",
    role: "Primary Tank · Burst DPS · Utility",
    desc: "Power of the Grimoire: harness a heavy, a vicious, and a travel form across three grimoire — the three starting forms.",
    color: "var(--c-worge)",
    hero: "https://i.imgur.com/BrQH0Bx.png",
    tiers: [
      { lvl: 0, label: "Power of the Grimoire", hint: "Three starting forms", auto: true, skills: [
        { n: "Heavy Form", i: "◈", d: "Bear grimoire — a massive tank form: huge HP and defense, threat generation, and damage reduction.", stats: { "Mana": 25, "CD": "30s", "Duration": "60s", "+HP": "50%" } },
        { n: "Vicious Form", i: "◆", d: "Boar grimoire — a savage DPS form: relentless tusk strikes that bleed and stun.", stats: { "Mana": 20, "CD": "30s", "Duration": "45s" } },
        { n: "Travel Form", i: "✦", d: "Ibex grimoire — a swift travel form: leap far, scale sheer cliffs, and never tire.", stats: { "Mana": 15, "CD": "20s", "Duration": "—" } },
      ] },
      { lvl: 1, label: "Pack Instincts", hint: "Pick 1 of 2", skills: [
        { n: "Howl", i: "♪", d: "AoE fear + debuff enemies around you.", stats: { "Mana": 15, "CD": "20s", "Duration": "3s", "Range": "10y" } },
        { n: "Pack Hunt", i: "◉", d: "Damage bonus when near allied units.", stats: { "Mana": 15, "CD": "25s", "Duration": "20s", "+DMG": "20%" } },
      ] },
      { lvl: 5, label: "Primal Mastery", hint: "Pick 1 of 2", skills: [
        { n: "Feral Rage", i: "✱", d: "+25% attack speed for duration.", stats: { "Mana": 20, "CD": "30s", "Duration": "10s", "+AS": "25%" } },
        { n: "Alpha Call", i: "✦", d: "Summon 2 temporary wolf allies.", stats: { "Mana": 30, "CD": "60s", "Duration": "30s", "Summons": 2 } },
      ] },
      { lvl: 10, label: "Advanced", hint: "Pick 1 of 3", skills: [
        { n: "Alpha Bear", i: "✜", d: "AoE taunt + tanking buffs while in Bear form.", stats: { "Mana": 25, "CD": "30s", "Duration": "10s", "Range": "15y" } },
        { n: "Raptor Form", i: "🦖", d: "Stealth DPS form. Crit strike bonus.", stats: { "Mana": 25, "CD": "30s", "Duration": "45s" } },
        { n: "Blood Frenzy", i: "♥", d: "Damage increases as health decreases.", stats: { "Mana": 20, "CD": "45s", "Duration": "15s", "+DMG": "50% lowHP" } },
      ] },
      { lvl: 15, label: "Apex Predator", hint: "Pick 1 of 2", skills: [
        { n: "Apex Predator", i: "◆", d: "Enhanced tracking. +30% damage vs wounded targets.", stats: { "Mana": 35, "CD": "60s", "Duration": "20s", "+DMG": "30%" } },
        { n: "Primal Fury", i: "⚡", d: "+100% all stats, costs HP/s while active.", stats: { "Mana": 40, "CD": "90s", "Duration": "10s", "+All": "100%" } },
      ] },
      { lvl: 20, label: "Legendary Choices", hint: "Pick 2 of 2", picks: 2, skills: [
        { n: "Worg Lord", i: "✪", d: "Ultimate tank form. Pack summoning + ultimate power.", stats: { "Mana": 60, "CD": "180s", "Duration": "30s", "+HP": "+100%" } },
        { n: "Primal Avatar", i: "☽", d: "Colossal form: huge stat increase and fear aura.", stats: { "Mana": 70, "CD": "180s", "Duration": "25s", "+Size": "Yes" } },
      ] },
    ],
  },
};

const ICON_ROOT = `${import.meta.env.BASE_URL}skill-icons`;
const ICON_DIR = {
  earth: `${ICON_ROOT}/EarthMage_Free/EarthMage_Free`,
  fire: `${ICON_ROOT}/FireMage_Free/FireMage_Free`,
  frost: `${ICON_ROOT}/FrostMage_Free/FrostMage_Free`,
  hunter: `${ICON_ROOT}/Hunter_Free/Hunter_Free`,
  necro: `${ICON_ROOT}/Necromancer_Free/Necromancer_Free`,
};

export const ICONS: Record<ClassId, Record<string, string>> = {
  mage: {
    "Mana Shield": `${ICON_DIR.frost}/FrostMage_21.png`,
    "Magic Missile": `${ICON_DIR.frost}/FrostMage_14.png`,
    "Heal": `${ICON_DIR.fire}/FireMage_13.png`,
    "Fireball": `${ICON_DIR.fire}/FireMage_28.png`,
    "Greater Heal": `${ICON_DIR.earth}/EarthMage_10.png`,
    "Lightning Chain": `${ICON_DIR.fire}/FireMage_25.png`,
    "Blink": `${ICON_DIR.frost}/FrostMage_19.png`,
    "Group Heal": `${ICON_DIR.fire}/FireMage_22.png`,
    "Meteor": `${ICON_DIR.fire}/FireMage_35.png`,
    "Portal": `${ICON_DIR.fire}/FireMage_30.png`,
    "Archmage": `${ICON_DIR.fire}/FireMage_40.png`,
    "Reality Tear": `${ICON_DIR.fire}/FireMage_20.png`,
  },
  warrior: {
    "Invulnerability": `${ICON_DIR.earth}/EarthMage_25.png`,
    "Taunt": `${ICON_DIR.earth}/EarthMage_13.png`,
    "Quick Strike": `${ICON_DIR.fire}/FireMage_2.png`,
    "Damage Surge": `${ICON_DIR.fire}/FireMage_26.png`,
    "Guardian's Aura": `${ICON_DIR.earth}/EarthMage_31.png`,
    "Dual Wield": `${ICON_DIR.hunter}/Hunter_15.png`,
    "Shield Specialist": `${ICON_DIR.earth}/EarthMage_4.png`,
    "Life Drain": `${ICON_DIR.necro}/Necromancer_16.png`,
    "Execute": `${ICON_DIR.fire}/FireMage_19.png`,
    "Double Strike": `${ICON_DIR.fire}/FireMage_17.png`,
    "Avatar Form": `${ICON_DIR.fire}/FireMage_33.png`,
    "Perfect Counter": `${ICON_DIR.earth}/EarthMage_26.png`,
  },
  ranger: {
    "Dire Wolf": `${ICON_DIR.hunter}/Hunter_6.png`,
    "Great Ape": `${ICON_DIR.hunter}/Hunter_8.png`,
    "War Kangaroo": `${ICON_DIR.hunter}/Hunter_9.png`,
    "Precision": `${ICON_DIR.hunter}/Hunter_4.png`,
    "Power Shot": `${ICON_DIR.hunter}/Hunter_24.png`,
    "Stealth Strike": `${ICON_DIR.hunter}/Hunter_14.png`,
    "Multi Shot": `${ICON_DIR.hunter}/Hunter_8.png`,
    "Shadow Step": `${ICON_DIR.hunter}/Hunter_6.png`,
    "Explosive Shot": `${ICON_DIR.hunter}/Hunter_17.png`,
    "Poison Blade": `${ICON_DIR.hunter}/Hunter_25.png`,
    "Trap Mastery": `${ICON_DIR.hunter}/Hunter_16.png`,
    "Rain of Arrows": `${ICON_DIR.hunter}/Hunter_22.png`,
    "Assassinate": `${ICON_DIR.hunter}/Hunter_15.png`,
    "Storm of Arrows": `${ICON_DIR.hunter}/Hunter_18.png`,
    "Shadow Master": `${ICON_DIR.hunter}/Hunter_21.png`,
  },
  worge: {
    "Heavy Form": `${ICON_DIR.earth}/EarthMage_20.png`,
    "Vicious Form": `${ICON_DIR.fire}/FireMage_3.png`,
    "Travel Form": `${ICON_DIR.hunter}/Hunter_7.png`,
    "Howl": `${ICON_DIR.hunter}/Hunter_9.png`,
    "Pack Hunt": `${ICON_DIR.hunter}/Hunter_1.png`,
    "Feral Rage": `${ICON_DIR.fire}/FireMage_14.png`,
    "Alpha Call": `${ICON_DIR.hunter}/Hunter_20.png`,
    "Alpha Bear": `${ICON_DIR.earth}/EarthMage_31.png`,
    "Raptor Form": `${ICON_DIR.fire}/FireMage_36.png`,
    "Blood Frenzy": `${ICON_DIR.fire}/FireMage_3.png`,
    "Apex Predator": `${ICON_DIR.hunter}/Hunter_7.png`,
    "Primal Fury": `${ICON_DIR.fire}/FireMage_34.png`,
    "Worg Lord": `${ICON_DIR.necro}/Necromancer_5.png`,
    "Primal Avatar": `${ICON_DIR.fire}/FireMage_33.png`,
  },
};

export function iconFor(cls: ClassId | null, skillName: string): string {
  if (!cls) return "";
  return ICONS[cls]?.[skillName] || "";
}
