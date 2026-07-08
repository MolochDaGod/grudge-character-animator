// GRUDGE Class Selector — UI adapter over canonical game-content class trees.
//
// Class skill data lives in @workspace/game-content (CLASSES). This module adds
// only presentation fields for the /classes HTML-style selector page.

import {
  CLASSES as CANONICAL,
  iconPathForClassSkill,
  type ClassId,
} from "@workspace/game-content";
import type { PrefabRaceId } from "@workspace/game-content";
import { grudgeAssetUrl } from "@/lib/grudge-api/client";
import { classEmblem, raceEmblem } from "@/lib/emblems";

export type { ClassId };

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
  elf: { name: "Elf", img: raceEmblem("elf" as PrefabRaceId), blurb: "Agile & arcane-touched. +DEX, +INT." },
  human: { name: "Human", img: raceEmblem("human"), blurb: "Balanced and versatile. +ALL." },
  dwarf: { name: "Dwarf", img: raceEmblem("dwarf"), blurb: "Stoic and resilient. +VIT, +STR." },
  orc: { name: "Orc", img: raceEmblem("orc"), blurb: "Savage power. +STR, +END." },
  barbarian: { name: "Barbarian", img: raceEmblem("barbarian"), blurb: "Relentless fury. +STR, +LCK." },
  undead: { name: "Undead", img: raceEmblem("undead"), blurb: "Deathless and cursed. +WIS, +END." },
};

/** Decorative selector backdrop (presentation-only, not canonical data). */
export const PANEL_BG = "https://i.imgur.com/0SOCXgv.png";

function selectorIcon(cls: ClassId, skillName: string): string {
  const path = iconPathForClassSkill(cls, skillName);
  return path ? grudgeAssetUrl(path) : "";
}

export const CLASSES: Record<ClassId, ClassDef> = Object.fromEntries(
  CANONICAL.map((c) => [
    c.id,
    {
      name: c.name,
      role: c.role,
      desc: c.description,
      color: c.color,
      hero: classEmblem(c.id),
      tiers: c.tiers.map((t) => ({
        lvl: t.level,
        label: t.label,
        hint: t.hint ?? "",
        auto: t.auto,
        picks: t.picks,
        skills: t.skills.map((s) => ({
          n: s.label,
          i: s.icon ?? "◆",
          d: s.description,
          stats: s.stats ?? {},
        })),
      })),
    },
  ]),
) as Record<ClassId, ClassDef>;

export function iconFor(cls: ClassId | null, skillName: string): string {
  if (!cls) return "";
  return selectorIcon(cls, skillName);
}