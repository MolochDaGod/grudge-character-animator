import { uiAssetUrl } from "../config/assets";

// GRUDGE Warlords — race & class skill-tree data model.
//
// Ported from the reference class-selector. Four classes (Mage / Warrior /
// Ranger / Worg) each have six progression tiers (levels 0/1/5/10/15/20). The
// level-0 tier is auto-granted; every other tier offers a "pick N of M" choice.
// Skills are visual-only here: each carries a name, glyph, description and a
// loose stat bag, plus a resolved icon URL.
//
// Race/class IDs are also mapped onto the repo's existing RaceConfig + gear
// presets so the front door can hand a fully-resolved character to the viewer.

export type ClassId = "mage" | "warrior" | "ranger" | "worge";
export type GrudgeRaceId =
  | "elf" | "human" | "dwarf" | "orc" | "barbarian" | "undead";

export interface GrudgeRace {
  id: GrudgeRaceId;
  name: string;
  img: string;
  blurb: string;
  /** repo RaceConfig.id this maps onto */
  repoRaceId: string;
}

export interface SkillDef {
  n: string;                       // name
  i: string;                       // glyph fallback
  d: string;                       // description
  stats: Record<string, string | number>;
  icon: string;                    // resolved icon URL (may be "")
}

export interface ClassTierDef {
  lvl: number;
  label: string;
  hint: string;
  auto?: boolean;
  picks: number;                   // how many to pick (auto tiers = its skill count)
  skills: SkillDef[];
}

export interface GrudgeClass {
  id: ClassId;
  name: string;
  role: string;
  emoji: string;
  desc: string;
  color: string;
  hero: string;
  /** repo gear-preset id this class maps onto, with graceful fallback */
  presetId: string;
  tiers: ClassTierDef[];
}

// ── Races ─────────────────────────────────────────────────────────────────────
const raceEmblem = (raceId: GrudgeRaceId) => uiAssetUrl(`/assets/emblems/${raceId}.webp`);

export const GRUDGE_RACES: GrudgeRace[] = [
  { id: "human",     name: "Human",     img: raceEmblem("human"),     blurb: "Balanced and versatile. +ALL.",       repoRaceId: "western-kingdoms" },
  { id: "elf",       name: "Elf",       img: raceEmblem("elf"),       blurb: "Agile & arcane-touched. +DEX, +INT.", repoRaceId: "high-elves" },
  { id: "dwarf",     name: "Dwarf",     img: raceEmblem("dwarf"),     blurb: "Stoic and resilient. +VIT, +STR.",    repoRaceId: "dwarves" },
  { id: "orc",       name: "Orc",       img: raceEmblem("orc"),       blurb: "Savage power. +STR, +END.",           repoRaceId: "orcs" },
  { id: "barbarian", name: "Barbarian", img: raceEmblem("barbarian"), blurb: "Relentless fury. +STR, +LCK.",        repoRaceId: "barbarians" },
  { id: "undead",    name: "Undead",    img: raceEmblem("undead"),    blurb: "Deathless and cursed. +WIS, +END.",   repoRaceId: "undead" },
];

export function repoRaceIdFor(raceId: GrudgeRaceId): string {
  return GRUDGE_RACES.find((r) => r.id === raceId)?.repoRaceId ?? "western-kingdoms";
}

// ── Skill icons ───────────────────────────────────────────────────────────────
// Icons live (downscaled) under public/assets/skills/skillsicons/<set>/<Name>_<n>.png
const ICON_DIR: Record<string, string> = {
  earth: "/assets/skills/skillsicons/earth/EarthMage",
  fire: "/assets/skills/skillsicons/fire/FireMage",
  frost: "/assets/skills/skillsicons/frost/FrostMage",
  hunter: "/assets/skills/skillsicons/hunter/Hunter",
  necro: "/assets/skills/skillsicons/necro/Necromancer",
};
const px = (set: keyof typeof ICON_DIR, n: number) =>
  uiAssetUrl(`${ICON_DIR[set]}_${n}.png`);

const ICONS: Record<ClassId, Record<string, string>> = {
  mage: {
    "Mana Shield": px("frost", 21), "Magic Missile": px("frost", 14), "Heal": px("fire", 13),
    "Fireball": px("fire", 28), "Greater Heal": px("earth", 10), "Lightning Chain": px("fire", 25),
    "Blink": px("frost", 19), "Group Heal": px("fire", 22), "Meteor": px("fire", 35),
    "Portal": px("fire", 30), "Archmage": px("fire", 40), "Reality Tear": px("fire", 20),
  },
  warrior: {
    "Invulnerability": px("earth", 25), "Taunt": px("earth", 13), "Quick Strike": px("fire", 2),
    "Damage Surge": px("fire", 26), "Guardian's Aura": px("earth", 31), "Dual Wield": px("hunter", 15),
    "Shield Specialist": px("earth", 4), "Life Drain": px("necro", 16), "Execute": px("fire", 19),
    "Double Strike": px("fire", 17), "Avatar Form": px("fire", 33), "Perfect Counter": px("earth", 26),
  },
  ranger: {
    "Dire Wolf": px("hunter", 6), "Great Ape": px("hunter", 8), "War Kangaroo": px("hunter", 9),
    "Precision": px("hunter", 4), "Power Shot": px("hunter", 24), "Stealth Strike": px("hunter", 14),
    "Multi Shot": px("hunter", 8), "Shadow Step": px("hunter", 6), "Explosive Shot": px("hunter", 17),
    "Poison Blade": px("hunter", 25), "Trap Mastery": px("hunter", 16), "Rain of Arrows": px("hunter", 22),
    "Assassinate": px("hunter", 15), "Storm of Arrows": px("hunter", 18), "Shadow Master": px("hunter", 21),
  },
  worge: {
    "Bear Form": px("earth", 20), "Howl": px("hunter", 9), "Pack Hunt": px("hunter", 1),
    "Feral Rage": px("fire", 14), "Alpha Call": px("hunter", 20), "Alpha Bear": px("earth", 31),
    "Raptor Form": px("fire", 36), "Blood Frenzy": px("fire", 3), "Apex Predator": px("hunter", 7),
    "Primal Fury": px("fire", 34), "Worg Lord": px("necro", 5), "Primal Avatar": px("fire", 33),
  },
};

export function iconFor(cls: ClassId, skillName: string): string {
  return ICONS[cls]?.[skillName] ?? "";
}

// ── Class skill trees ─────────────────────────────────────────────────────────
// Raw tier definitions (auto tier => picks = skill count; otherwise explicit).
interface RawTier {
  lvl: number; label: string; hint: string; auto?: boolean; picks?: number;
  skills: Array<Omit<SkillDef, "icon">>;
}

interface RawClass {
  id: ClassId; name: string; role: string; emoji: string; desc: string;
  color: string; hero: string; presetId: string; tiers: RawTier[];
}

const RAW_CLASSES: RawClass[] = [
  {
    id: "mage", name: "Mage Priest", role: "Primary Healer · Magic DPS · Utility", emoji: "🔮",
    desc: "Mana Shield & Mobility — mana-based shield, Blink teleport, and portals.",
    color: "#8b5cf6", hero: "/assets/class-emblems/mage.webp", presetId: "mage",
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
    id: "warrior", name: "Warrior", role: "Tank · DPS · Paladin", emoji: "🗡️",
    desc: "Flexible fighter — can spec tank, DPS, or paladin support.",
    color: "#ef4444", hero: "/assets/class-emblems/warrior.webp", presetId: "warrior",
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
    id: "ranger", name: "Ranger Scout", role: "Primary DPS · Utility · Off-Tank", emoji: "🏹",
    desc: "Dual specialization — ranged master or melee assassin with traps and mobility.",
    color: "#22c55e", hero: "/assets/class-emblems/ranger.webp", presetId: "ranger",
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
    id: "worge", name: "Worg Shapeshifter", role: "Primary Tank · Burst DPS · Utility", emoji: "🐺",
    desc: "Shapeshifting: become different animal forms with unique stats and roles.",
    color: "#f59e0b", hero: "/assets/class-emblems/worge.webp", presetId: "warrior",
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
];

export const GRUDGE_CLASSES: GrudgeClass[] = RAW_CLASSES.map((c) => ({
  id: c.id, name: c.name, role: c.role, emoji: c.emoji, desc: c.desc,
  color: c.color, hero: uiAssetUrl(c.hero), presetId: c.presetId,
  tiers: c.tiers.map((t) => ({
    lvl: t.lvl, label: t.label, hint: t.hint, auto: t.auto,
    picks: t.auto ? t.skills.length : (t.picks ?? 1),
    skills: t.skills.map((s) => ({ ...s, icon: iconFor(c.id, s.n) })),
  })),
}));

export function getClass(id: ClassId): GrudgeClass | undefined {
  return GRUDGE_CLASSES.find((c) => c.id === id);
}

/** locate a skill (auto or pickable) within a class, returning its tier level */
export function findSkillInClass(
  cls: GrudgeClass,
  skillName: string,
): { skill: SkillDef; tier: number } | null {
  for (const t of cls.tiers) {
    const skill = t.skills.find((s) => s.n === skillName);
    if (skill) return { skill, tier: t.lvl };
  }
  return null;
}

/** total non-auto picks a class requires to be "complete" */
export function requiredPicks(cls: GrudgeClass): number {
  return cls.tiers.filter((t) => !t.auto).reduce((a, t) => a + t.picks, 0);
}

export type ClassPicks = Record<number, string[]>; // tier level -> picked skill names

/** picks made so far across non-auto tiers */
export function madePicks(cls: GrudgeClass, picks: ClassPicks): number {
  return cls.tiers
    .filter((t) => !t.auto)
    .reduce((a, t) => a + Math.min((picks[t.lvl] ?? []).length, t.picks), 0);
}

export function isBuildComplete(cls: GrudgeClass, picks: ClassPicks): boolean {
  return madePicks(cls, picks) >= requiredPicks(cls);
}

/** ordered, flat list of every chosen skill (auto + picked) for a build */
export function chosenSkills(cls: GrudgeClass, picks: ClassPicks): SkillDef[] {
  const out: SkillDef[] = [];
  for (const tier of cls.tiers) {
    if (tier.auto) {
      out.push(...tier.skills);
    } else {
      const names = picks[tier.lvl] ?? [];
      for (const name of names) {
        const s = tier.skills.find((sk) => sk.n === name);
        if (s) out.push(s);
      }
    }
  }
  return out;
}
