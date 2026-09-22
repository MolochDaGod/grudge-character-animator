// GRUDGE Warlords — race & class skill-tree UI adapter.
//
// Class trees, icons, and skill metadata are canonical in @workspace/game-content.
// This module adds viewer-only presentation (emblems, hero art, resolved CDN URLs).

import {
  CLASSES,
  CLASS_FAMILY,
  iconPathForClassSkill,
  type ClassId,
  type FoundryClassKit,
} from "@workspace/game-content";
import { uiAssetUrl } from "../config/assets";

export type { ClassId };
export type GrudgeRaceId =
  | "elf" | "human" | "dwarf" | "orc" | "barbarian" | "undead";

export interface GrudgeRace {
  id: GrudgeRaceId;
  name: string;
  img: string;
  blurb: string;
  /** Short flavor for the right lore panel (Undead-style create UI) */
  lore?: string;
  /** Bullet bonuses shown under the race title */
  bonuses?: string[];
  /** repo RaceConfig.id this maps onto */
  repoRaceId: string;
}

export interface SkillDef {
  /** Canonical skill id (`mage.fireball`, …) for cross-app bridges. */
  id: string;
  n: string;
  i: string;
  d: string;
  stats: Record<string, string | number>;
  icon: string;
}

export interface ClassTierDef {
  lvl: number;
  label: string;
  hint: string;
  auto?: boolean;
  picks: number;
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
  presetId: string;
  kit: FoundryClassKit;
  tiers: ClassTierDef[];
}

const CLASS_EMOJI: Record<ClassId, string> = {
  mage: "🔮",
  priest: "✚",
  warrior: "🗡️",
  raider: "⚔",
  ranger: "🏹",
  thief: "◇",
  worge: "🐺",
  verduror: "☽",
};

const raceEmblem = (raceId: GrudgeRaceId) => uiAssetUrl(`/assets/emblems/${raceId}.webp`);

export const GRUDGE_RACES: GrudgeRace[] = [
  {
    id: "human",
    name: "Human",
    img: raceEmblem("human"),
    blurb: "Balanced and versatile. +ALL.",
    lore: "Children of the Western Kingdoms — adaptable steel and faith. They bend every profession to their will.",
    bonuses: ["+ALL ATTRIBUTES", "+CRAFTING SPEED", "FACTION: CRUSADE"],
    repoRaceId: "western-kingdoms",
  },
  {
    id: "elf",
    name: "Elf",
    img: raceEmblem("elf"),
    blurb: "Agile & arcane-touched. +DEX, +INT.",
    lore: "High-Elven blood remembers the first starlight. Precision bows and cold magic cut cleaner than any axe.",
    bonuses: ["+DEXTERITY", "+INTELLIGENCE", "FACTION: FABLED"],
    repoRaceId: "high-elves",
  },
  {
    id: "dwarf",
    name: "Dwarf",
    img: raceEmblem("dwarf"),
    blurb: "Stoic and resilient. +VIT, +STR.",
    lore: "Stone-born forges of the deep holds. What a Dwarf builds endures; what a Dwarf strikes does not.",
    bonuses: ["+VITALITY", "+STRENGTH", "FACTION: LEGION"],
    repoRaceId: "dwarves",
  },
  {
    id: "orc",
    name: "Orc",
    img: raceEmblem("orc"),
    blurb: "Savage power. +STR, +END.",
    lore: "Warbands of the broken marches. Strength is law; the weak become the anvil.",
    bonuses: ["+STRENGTH", "+ENDURANCE", "FACTION: LEGION"],
    repoRaceId: "orcs",
  },
  {
    id: "barbarian",
    name: "Barbarian",
    img: raceEmblem("barbarian"),
    blurb: "Relentless fury. +STR, +AGI, +END.",
    lore: "Storm-clan raiders who laugh at walls. Fury is a weapon; steel and stamina favor the bold.",
    bonuses: ["+STRENGTH", "+AGILITY", "+ENDURANCE", "FACTION: CRUSADE"],
    repoRaceId: "barbarians",
  },
  {
    id: "undead",
    name: "Undead",
    img: raceEmblem("undead"),
    blurb: "Deathless and cursed. +WIS, +END.",
    lore: "The resurrected bones of the past. Undead are masters of magic or melee — death is only their first lesson.",
    bonuses: ["+INCREASED ATTACK", "+INCREASED MANA", "FACTION: UNDEAD"],
    repoRaceId: "undead",
  },
];

export function repoRaceIdFor(raceId: GrudgeRaceId | string): string {
  const hit = GRUDGE_RACES.find((r) => r.id === raceId || r.repoRaceId === raceId);
  return hit?.repoRaceId ?? "western-kingdoms";
}

/** Product id: western-kingdoms / wk → human */
export function productRaceIdFor(repoOrProductId: string): GrudgeRaceId {
  const hit = GRUDGE_RACES.find(
    (r) => r.id === repoOrProductId || r.repoRaceId === repoOrProductId,
  );
  return hit?.id ?? "human";
}

export function iconFor(cls: ClassId, skillName: string): string {
  const path = iconPathForClassSkill(cls, skillName);
  return path ? uiAssetUrl(path) : "";
}

export const GRUDGE_CLASSES: GrudgeClass[] = CLASSES.map((c) => ({
  id: c.id,
  name: c.name,
  role: c.role,
  emoji: CLASS_EMOJI[c.id],
  desc: c.description,
  color: c.color,
  hero: uiAssetUrl(`/assets/class-emblems/${CLASS_FAMILY[c.id]}.webp`),
  presetId: c.presetId,
  kit: c.kit,
  tiers: c.tiers.map((t) => ({
    lvl: t.level,
    label: t.label,
    hint: t.hint ?? "",
    auto: t.auto,
    picks: t.picks,
    skills: t.skills.map((s) => ({
      id: s.id,
      n: s.label,
      i: s.icon ?? "◆",
      d: s.description,
      stats: s.stats ?? {},
      icon: s.iconPath
        ? s.iconPath.startsWith("http://") || s.iconPath.startsWith("https://")
          ? s.iconPath
          : uiAssetUrl(s.iconPath)
        : iconFor(c.id, s.label),
    })),
  })),
}));

export function getClass(id: ClassId): GrudgeClass | undefined {
  return GRUDGE_CLASSES.find((c) => c.id === id);
}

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

export function requiredPicks(cls: GrudgeClass): number {
  return cls.tiers.filter((t) => !t.auto).reduce((a, t) => a + t.picks, 0);
}

export type ClassPicks = Record<number, string[]>;

export function madePicks(cls: GrudgeClass, picks: ClassPicks): number {
  return cls.tiers
    .filter((t) => !t.auto)
    .reduce((a, t) => a + Math.min((picks[t.lvl] ?? []).length, t.picks), 0);
}

export function isBuildComplete(cls: GrudgeClass, picks: ClassPicks): boolean {
  return madePicks(cls, picks) >= requiredPicks(cls);
}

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