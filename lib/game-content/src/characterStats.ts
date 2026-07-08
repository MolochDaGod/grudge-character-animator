// Canonical GRUDGE character stat engine — single source of truth for attribute
// allocation → 37 derived stats. Synced with stats-guide / grudgeStats reference.
// Combat math (DR, mitigation) lives in combat.ts; this module applies DR to points.

import { effectivePoints } from "./combat";

export const TOTAL_POINTS = 160;

export type AttributeName =
  | "Strength" | "Intellect" | "Vitality" | "Dexterity"
  | "Endurance" | "Wisdom" | "Agility" | "Tactics";

export const ATTRIBUTE_NAMES: AttributeName[] = [
  "Strength", "Intellect", "Vitality", "Dexterity",
  "Endurance", "Wisdom", "Agility", "Tactics",
];

export type AttributePoints = Record<AttributeName, number>;

export interface AttributeGain {
  label: string;
  value: number;
}

export interface AttributeDefinition {
  description: string;
  fullDescription: string;
  emoji: string;
  color: string;
  gains: Record<string, AttributeGain>;
}

export const ATTRIBUTE_DEFINITIONS: Record<AttributeName, AttributeDefinition> = {
  Strength: {
    description: "Physical might and raw power.",
    fullDescription:
      "Increases raw damage output, physical defense, and health. Warriors and melee builds scale heavily with Strength.",
    emoji: "💪",
    color: "#ef4444",
    gains: {
      health: { label: "Health", value: 5 },
      damage: { label: "Physical Damage", value: 1.25 },
      defense: { label: "Physical Defense", value: 4 },
      block: { label: "Block Chance", value: 0.2 },
      drainHealth: { label: "Lifesteal", value: 0.075 },
      stagger: { label: "Stagger on Hit", value: 0.04 },
      mana: { label: "Mana Pool", value: 1 },
      stamina: { label: "Stamina", value: 0.8 },
      accuracy: { label: "Attack Accuracy", value: 0.08 },
      healthRegen: { label: "Health Regen/s", value: 0.02 },
      damageReduction: { label: "Damage Reduction", value: 0.02 },
    },
  },
  Intellect: {
    description: "Mental acuity and spellcasting power.",
    fullDescription:
      "Powers magical damage, mana regeneration, and ability cooldown reduction. Casters scale directly with Intellect.",
    emoji: "🧠",
    color: "#8b5cf6",
    gains: {
      mana: { label: "Mana Pool", value: 9 },
      damage: { label: "Magical Damage", value: 1.5 },
      defense: { label: "Magical Defense", value: 2 },
      manaRegen: { label: "Mana Regen/s", value: 0.04 },
      cooldownReduction: { label: "Cooldown Reduction", value: 0.075 },
      spellAccuracy: { label: "Spell Accuracy", value: 0.15 },
      health: { label: "Health", value: 3 },
      stamina: { label: "Stamina", value: 0.4 },
      accuracy: { label: "Attack Accuracy", value: 0.1 },
      abilityCost: { label: "Ability Cost Reduction", value: 0.05 },
    },
  },
  Vitality: {
    description: "Physical endurance and life force.",
    fullDescription:
      "Maximizes health pool and provides passive health regeneration. Vital for tanks and sustained damage builds.",
    emoji: "❤",
    color: "#22c55e",
    gains: {
      health: { label: "Health", value: 25 },
      defense: { label: "Physical Defense", value: 1.5 },
      healthRegen: { label: "Health Regen/s", value: 0.06 },
      damageReduction: { label: "Damage Reduction", value: 0.04 },
      bleedResist: { label: "Bleed Resistance", value: 0.15 },
      mana: { label: "Mana Pool", value: 1.5 },
      stamina: { label: "Stamina", value: 1 },
      resistance: { label: "Magic Resistance", value: 0.08 },
      armor: { label: "Armor Rating", value: 0.2 },
    },
  },
  Dexterity: {
    description: "Hand-eye coordination and finesse.",
    fullDescription:
      "Dominates critical chance, attack speed, and accuracy. Rogues and archers scale with Dexterity.",
    emoji: "🎯",
    color: "#f59e0b",
    gains: {
      damage: { label: "Damage", value: 0.9 },
      criticalChance: { label: "Critical Chance", value: 0.3 },
      accuracy: { label: "Attack Accuracy", value: 0.25 },
      attackSpeed: { label: "Attack Speed", value: 0.2 },
      evasion: { label: "Evasion Chance", value: 0.125 },
      criticalDamage: { label: "Critical Damage Multiplier", value: 0.2 },
      defense: { label: "Physical Defense", value: 1.2 },
      stamina: { label: "Stamina", value: 0.6 },
      movementSpeed: { label: "Movement Speed", value: 0.08 },
      reflexTime: { label: "Reaction Time Bonus", value: 0.03 },
      health: { label: "Health", value: 3 },
    },
  },
  Endurance: {
    description: "Stamina reserves and physical resistance.",
    fullDescription:
      "Builds stamina for abilities and provides armor scaling. Synergizes with blocking playstyles.",
    emoji: "🛡",
    color: "#6366f1",
    gains: {
      stamina: { label: "Stamina", value: 6 },
      defense: { label: "Physical Defense", value: 5 },
      blockEffect: { label: "Block Effectiveness", value: 0.175 },
      ccResistance: { label: "CC Duration Reduction", value: 0.1 },
      armor: { label: "Armor Rating", value: 0.6 },
      defenseBreakResist: { label: "Armor Break Resistance", value: 0.125 },
      health: { label: "Health", value: 8 },
      mana: { label: "Mana Pool", value: 1 },
      healthRegen: { label: "Health Regen/s", value: 0.02 },
      block: { label: "Block Chance", value: 0.12 },
    },
  },
  Wisdom: {
    description: "Mental fortitude and magical resilience.",
    fullDescription:
      "Primary counter to magical damage. Scales resistance and spell block.",
    emoji: "✨",
    color: "#06b6d4",
    gains: {
      mana: { label: "Mana Pool", value: 6 },
      defense: { label: "Magical Defense", value: 5.5 },
      resistance: { label: "Magic Resistance", value: 0.25 },
      cdrResist: { label: "CDR Resistance", value: 0.2 },
      statusEffect: { label: "Status Effect Duration Reduction", value: 0.075 },
      spellblock: { label: "Spell Block Chance", value: 0.125 },
      health: { label: "Health", value: 4 },
      stamina: { label: "Stamina", value: 0.5 },
      damageReduction: { label: "Damage Reduction", value: 0.03 },
      spellAccuracy: { label: "Spell Accuracy", value: 0.1 },
    },
  },
  Agility: {
    description: "Speed, reflexes, and positioning.",
    fullDescription:
      "Increases movement speed, dodge chance, and evasion.",
    emoji: "⚡",
    color: "#10b981",
    gains: {
      movementSpeed: { label: "Movement Speed", value: 0.15 },
      evasion: { label: "Evasion Chance", value: 0.225 },
      dodge: { label: "Dodge Cooldown Reduction", value: 0.15 },
      reflexTime: { label: "Reaction Time Bonus", value: 0.04 },
      criticalEvasion: { label: "Crit Evasion", value: 0.25 },
      fallDamage: { label: "Fall Damage Reduction", value: 0.2 },
      stamina: { label: "Stamina", value: 1 },
      accuracy: { label: "Attack Accuracy", value: 0.1 },
      attackSpeed: { label: "Attack Speed", value: 0.05 },
      damage: { label: "Damage", value: 0.3 },
      health: { label: "Health", value: 3 },
    },
  },
  Tactics: {
    description: "Strategic thinking and ability control.",
    fullDescription:
      "Grants penetration stats and a scaling +0.5% bonus to all non-resource derived stats per effective point.",
    emoji: "📜",
    color: "#f97316",
    gains: {
      stamina: { label: "Stamina", value: 3 },
      abilityCost: { label: "Ability Cost Reduction", value: 0.075 },
      armorPenetration: { label: "Armor Penetration", value: 0.2 },
      blockPenetration: { label: "Block Penetration", value: 0.175 },
      defenseBreak: { label: "Defense Break Power", value: 0.1 },
      comboCooldownRed: { label: "Combo Cooldown Reduction", value: 0.125 },
      damage: { label: "Damage", value: 0.4 },
      defense: { label: "Physical Defense", value: 1 },
      mana: { label: "Mana Pool", value: 1.5 },
      cooldownReduction: { label: "Cooldown Reduction", value: 0.05 },
      health: { label: "Health", value: 3 },
    },
  },
};

/** Flat per-point gains per attribute (Panel / game UI consumption). */
export const ATTR_DEFS: Record<AttributeName, { gains: Record<string, number> }> =
  Object.fromEntries(
    ATTRIBUTE_NAMES.map((name) => [
      name,
      {
        gains: Object.fromEntries(
          Object.entries(ATTRIBUTE_DEFINITIONS[name].gains).map(([k, g]) => [k, g.value]),
        ),
      },
    ]),
  ) as Record<AttributeName, { gains: Record<string, number> }>;

export type StatBlock = Record<string, number>;

export const BASE_STATS: StatBlock = {
  health: 250, mana: 100, stamina: 100, damage: 0, defense: 0, block: 0,
  blockEffect: 0, evasion: 0, accuracy: 0, criticalChance: 0, criticalDamage: 0,
  attackSpeed: 0, movementSpeed: 0, resistance: 0, cdrResist: 0,
  defenseBreakResist: 0, armorPenetration: 0, blockPenetration: 0,
  defenseBreak: 0, drainHealth: 0, manaRegen: 0, healthRegen: 0,
  cooldownReduction: 0, abilityCost: 0, spellAccuracy: 0, stagger: 0,
  ccResistance: 0, armor: 0, damageReduction: 0, bleedResist: 0,
  statusEffect: 0, spellblock: 0, dodge: 0, reflexTime: 0, criticalEvasion: 0,
  fallDamage: 0, comboCooldownRed: 0,
};

export const STAT_DESCRIPTIONS: Record<string, string> = {
  health: "Total hit points.", mana: "Energy for abilities.",
  stamina: "Fuel for physical actions.", damage: "Base damage dealt.",
  defense: "Reduces physical damage.", block: "Chance to block attacks.",
  blockEffect: "Damage reduction on block.", evasion: "Chance to avoid damage.",
  accuracy: "Chance to hit.", criticalChance: "Chance of critical hit.",
  criticalDamage: "Extra damage on crit.", attackSpeed: "How fast you attack.",
  movementSpeed: "How fast you move.", resistance: "Reduces magical damage.",
  cdrResist: "Reduces enemy Cooldown Reduction.",
  defenseBreakResist: "Resistance to Armor Break.",
  armorPenetration: "Bypasses enemy Defense.",
  blockPenetration: "Attacks ignore Block Chance.",
  defenseBreak: "Reduces enemy Defense.", drainHealth: "Heals for % of damage dealt.",
  manaRegen: "Mana regen per second.", healthRegen: "Health regen per second.",
  cooldownReduction: "Reduces ability cooldowns.", abilityCost: "Reduces ability costs.",
  spellAccuracy: "Hit chance for spells.", stagger: "Chance to interrupt enemies.",
  ccResistance: "Reduces duration of stuns.", armor: "Flat physical defense.",
  damageReduction: "Reduces all incoming damage.", bleedResist: "Resistance to bleeding.",
  statusEffect: "Reduces duration of debuffs.", spellblock: "Chance to negate spells.",
  dodge: "Reduces cooldown of dodge ability.", reflexTime: "Bonus to reaction time.",
  criticalEvasion: "Chance to avoid crits.", fallDamage: "Reduces fall damage.",
  comboCooldownRed: "Cooldown reduction for combos.",
};

export const PERCENTAGE_STATS = new Set<string>([
  "attackSpeed", "accuracy", "criticalChance", "criticalDamage", "block",
  "blockEffect", "evasion", "resistance", "drainHealth", "damageReduction",
  "movementSpeed", "cooldownReduction", "armorPenetration", "blockPenetration",
  "ccResistance", "spellblock", "defenseBreak", "spellAccuracy", "cdrResist",
  "defenseBreakResist", "bleedResist", "statusEffect", "dodge", "reflexTime",
  "criticalEvasion", "fallDamage", "comboCooldownRed", "stagger", "abilityCost",
]);

const TACTICS_RESOURCE_KEYS = new Set(["health", "mana", "stamina"]);

export function emptyAttributePoints(): AttributePoints {
  return {
    Strength: 0, Intellect: 0, Vitality: 0, Dexterity: 0,
    Endurance: 0, Wisdom: 0, Agility: 0, Tactics: 0,
  };
}

export function totalPointsSpent(points: Partial<AttributePoints> | Record<string, number>): number {
  return ATTRIBUTE_NAMES.reduce((a, k) => a + (Number(points[k]) || 0), 0);
}

/**
 * Turn allocated attribute points into the 37 derived stats.
 * Applies diminishing returns per attribute, then Tactics global multiplier.
 */
export function calculateStatsFromAttributes(
  points: Partial<AttributePoints> | Record<string, number>,
): StatBlock {
  const stats: StatBlock = { ...BASE_STATS };

  for (const attr of ATTRIBUTE_NAMES) {
    const pts = Number(points[attr]) || 0;
    if (pts <= 0) continue;
    const eff = effectivePoints(pts);
    for (const [key, gain] of Object.entries(ATTRIBUTE_DEFINITIONS[attr].gains)) {
      if (stats[key] !== undefined) stats[key] += gain.value * eff;
    }
  }

  const tacticsPoints = Number(points.Tactics) || 0;
  if (tacticsPoints > 0) {
    const mult = 1 + (effectivePoints(tacticsPoints) * 0.5) / 100;
    for (const key of Object.keys(stats)) {
      if (!TACTICS_RESOURCE_KEYS.has(key)) stats[key] *= mult;
    }
  }

  return stats;
}

export function calculateCombatPower(stats: StatBlock): number {
  const ehp = stats.health * (1 + stats.defense / 100) * (1 + stats.resistance / 100);
  const dps = (stats.damage + 10) *
    (1 + (stats.criticalChance / 100) * (stats.criticalDamage / 100)) *
    (1 + stats.attackSpeed / 100);
  const utility = stats.cooldownReduction * 2 + stats.manaRegen * 10 + stats.movementSpeed * 2;
  return Math.floor(ehp * 0.4 + dps * 2.5 + utility * 5);
}

export function prettyStatLabel(key: string): string {
  return key.replace(/([A-Z])/g, " $1").trim().replace(/^./, (c) => c.toUpperCase());
}

export function formatStatValue(key: string, stats: StatBlock): string {
  const v = stats[key] || 0;
  return PERCENTAGE_STATS.has(key) ? v.toFixed(2) : String(Math.floor(v));
}