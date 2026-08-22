/**
 * Canonical L1 starting attributes for Foundry create.
 *
 * SSOT tables copied from Warlords gameData FALLBACK_RACES / FALLBACK_CLASSES
 * (grudge-guide / ObjectStore race+class baseStats). Do not invent new kits.
 *
 * Formula: starting = race.baseStats + class.baseStats (per attribute, 0-fill).
 * Unarmed / harvest: race only.
 */

import type { AttributePoints, AttributeName } from "../types/grudgeStats";
import { ATTRIBUTE_NAMES, emptyAttributePoints } from "../types/grudgeStats";
import type { GrudgeRaceId } from "../types/grudgeClasses";
import type { ClassId } from "../types/grudgeClasses";

/** Race baseStats — client/src/lib/gameData.ts FALLBACK_RACES */
export const RACE_BASE_ATTRIBUTES: Record<GrudgeRaceId, AttributePoints> = {
  human: {
    Strength: 1,
    Intellect: 1,
    Vitality: 1,
    Dexterity: 1,
    Endurance: 1,
    Wisdom: 1,
    Agility: 1,
    Tactics: 1,
  },
  orc: {
    Strength: 4,
    Intellect: 0,
    Vitality: 2,
    Dexterity: 0,
    Endurance: 2,
    Wisdom: 0,
    Agility: 0,
    Tactics: 0,
  },
  elf: {
    Strength: 0,
    Intellect: 3,
    Vitality: 0,
    Dexterity: 2,
    Endurance: 0,
    Wisdom: 1,
    Agility: 2,
    Tactics: 0,
  },
  undead: {
    Strength: 1,
    Intellect: 0,
    Vitality: 3,
    Dexterity: 0,
    Endurance: 2,
    Wisdom: 2,
    Agility: 0,
    Tactics: 0,
  },
  barbarian: {
    Strength: 3,
    Intellect: 0,
    Vitality: 1,
    Dexterity: 0,
    Endurance: 1,
    Wisdom: 0,
    Agility: 2,
    Tactics: 1,
  },
  dwarf: {
    Strength: 1,
    Intellect: 0,
    Vitality: 2,
    Dexterity: 1,
    Endurance: 3,
    Wisdom: 1,
    Agility: 0,
    Tactics: 0,
  },
};

/**
 * Class starter lean — gameData FALLBACK_CLASSES baseStats
 * (freeform archetype flavor, not full 20-pt kits).
 */
export const CLASS_BASE_ATTRIBUTES: Record<ClassId, AttributePoints> = {
  warrior: {
    Strength: 2,
    Intellect: 0,
    Vitality: 1,
    Dexterity: 0,
    Endurance: 1,
    Wisdom: 0,
    Agility: 0,
    Tactics: 1,
  },
  mage: {
    Strength: 0,
    Intellect: 3,
    Vitality: 0,
    Dexterity: 0,
    Endurance: 0,
    Wisdom: 2,
    Agility: 0,
    Tactics: 0,
  },
  ranger: {
    Strength: 0,
    Intellect: 0,
    Vitality: 0,
    Dexterity: 2,
    Endurance: 0,
    Wisdom: 0,
    Agility: 2,
    Tactics: 1,
  },
  worge: {
    Strength: 1,
    Intellect: 0,
    Vitality: 2,
    Dexterity: 0,
    Endurance: 1,
    Wisdom: 0,
    Agility: 1,
    Tactics: 0,
  },
  raider: {
    Strength: 2,
    Intellect: 0,
    Vitality: 0,
    Dexterity: 1,
    Endurance: 1,
    Wisdom: 0,
    Agility: 1,
    Tactics: 0,
  },
  priest: {
    Strength: 0,
    Intellect: 1,
    Vitality: 1,
    Dexterity: 0,
    Endurance: 0,
    Wisdom: 3,
    Agility: 0,
    Tactics: 0,
  },
  thief: {
    Strength: 0,
    Intellect: 0,
    Vitality: 0,
    Dexterity: 2,
    Endurance: 0,
    Wisdom: 0,
    Agility: 3,
    Tactics: 0,
  },
  verduror: {
    Strength: 0,
    Intellect: 1,
    Vitality: 1,
    Dexterity: 0,
    Endurance: 0,
    Wisdom: 2,
    Agility: 1,
    Tactics: 0,
  },
};

function addPoints(a: AttributePoints, b: Partial<AttributePoints>): AttributePoints {
  const out = emptyAttributePoints();
  for (const k of ATTRIBUTE_NAMES) {
    out[k] = (Number(a[k]) || 0) + (Number(b[k]) || 0);
  }
  return out;
}

/**
 * Canonical starting attribute block for Foundry display + Railway save.
 */
export function getStartingAttributes(opts: {
  raceId?: string | null;
  classId?: string | null;
  harvestMode?: boolean;
}): AttributePoints {
  const raceKey = (opts.raceId || "human").toLowerCase() as GrudgeRaceId;
  const race =
    RACE_BASE_ATTRIBUTES[raceKey] ?? RACE_BASE_ATTRIBUTES.human;

  if (opts.harvestMode || !opts.classId) {
    return { ...race };
  }

  const classKey = opts.classId.toLowerCase() as ClassId;
  // worg alias used in some loadouts
  const cls =
    CLASS_BASE_ATTRIBUTES[classKey] ||
    (classKey === ("worg" as ClassId)
      ? CLASS_BASE_ATTRIBUTES.worge
      : null) ||
    emptyAttributePoints();

  return addPoints(race, cls);
}

export function attributeTotal(points: AttributePoints): number {
  return ATTRIBUTE_NAMES.reduce((s, k) => s + (Number(points[k]) || 0), 0);
}

export function isPrimaryAttr(
  points: AttributePoints,
  name: AttributeName,
): boolean {
  const v = Number(points[name]) || 0;
  if (v <= 0) return false;
  const max = Math.max(...ATTRIBUTE_NAMES.map((k) => Number(points[k]) || 0));
  return v === max && max > 0;
}
