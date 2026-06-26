// GRUDGE Warlords — exact character stat system.
//
// Faithful TypeScript port of the reference "Ultimate Character Builder":
// 8 attributes, a 160-point budget, per-attribute "gains" applied to a base
// stat block, a global Tactics multiplier (+0.5%/pt to everything except the
// three resource pools), plus combat-power, build-score, rank and class-tier
// derivation. Numbers must match the reference builder exactly.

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
      "Increases raw damage output, physical defense, and health. Warriors and melee builds scale heavily with Strength. Each point grants diminishing returns on damage beyond 50 points.",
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
      "Powers magical damage, mana regeneration, and ability cooldown reduction. Casters scale directly with Intellect. High Intellect reduces spell cast times by 0.2% per point. Countered heavily by Resistance.",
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
      "Maximizes health pool and provides passive health regeneration. Vital for tanks and sustained damage builds. Very effective against burst damage, but weak to percentage-based damage abilities.",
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
      "Dominates critical chance, attack speed, and accuracy. Rogues and archers scale with Dexterity. Provides attack speed bonus (0.4% per point). Critical hits bypass 40% of block chance.",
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
      "Builds stamina for abilities and provides armor scaling. High Endurance enables higher block effectiveness and reduces crowd control duration. Synergizes with blocking playstyles.",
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
      "Primary counter to magical damage. Scales resistance and provides magic immunity scaling. Each point provides 0.4% Cooldown Reduction Resistance (slows enemy cooldown reduction). Essential for magic-heavy environments.",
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
      "Increases movement speed, dodge chance, and evasion. Synergizes with high-risk playstyles. Each point grants 0.3% movement speed. Dodge provides invincibility frames (0.5s per dodge).",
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
      "Expertise in ability execution and resource management. Tactics grants a scaling bonus to all other stats based on total invested points (0.5% per point). High Tactics reduces ability costs, cooldowns, and provides armor penetration. Counters enemy Defense and Block. Essential for versatile builds.",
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

export interface ClassTier {
  minRank: number;
  maxRank: number;
  name: string;
  className: string;
  desc: string;
}

export const CLASS_TIERS: ClassTier[] = [
  { minRank: 1, maxRank: 10, name: "Legendary", className: "mystic-diamond", desc: "Mythical power achieved through perfect synergy." },
  { minRank: 11, maxRank: 50, name: "Warlord", className: "warlord-orange", desc: "A dominant force on the battlefield." },
  { minRank: 51, maxRank: 100, name: "Epic", className: "epic-purple", desc: "A hero of renown and great skill." },
  { minRank: 101, maxRank: 200, name: "Hero", className: "hero-blue", desc: "A capable adventurer with potential." },
  { minRank: 201, maxRank: 300, name: "Normal", className: "normal-grey", desc: "A standard combatant." },
];

export const TIER_COLORS: Record<string, string> = {
  "mystic-diamond": "#89f7fe",
  "warlord-orange": "#f97316",
  "epic-purple": "#a855f7",
  "hero-blue": "#3b82f6",
  "normal-grey": "#9ca3af",
  unclassified: "#4b5563",
};

export const CLASS_NAMES: string[] = (() => {
  const n: string[] = [];
  const p = ["Void", "Solar", "Lunar", "Star", "Chaos", "Holy", "Dark", "Blood", "Iron", "Storm", "Frost", "Fire", "Wind", "Earth", "Spirit", "Mind", "Soul", "Time", "Space", "Life"];
  const r = ["Walker", "Weaver", "Lord", "King", "Queen", "God", "Titan", "Slayer", "Breaker", "Maker", "Seer", "Sage", "Guard", "Blade", "Fist", "Shield", "Heart", "Eye", "Hand", "Wing"];
  n.push(
    "Primordial God-King", "Eternal Void Walker", "Celestial Archon",
    "Omniscient Sage", "Timeless Sentinel", "Reality Weaver",
    "Abyssal Sovereign", "Divine Arbiter", "Cosmic Guardian", "Transcendent Being",
  );
  for (let i = 0; i < 40; i++) n.push(`${p[i % 20]} ${r[i % 20]} Warlord`);
  for (let i = 0; i < 50; i++) n.push(`Epic ${p[i % 20]} ${r[i % 20]}`);
  for (let i = 0; i < 100; i++) n.push(`${p[i % 20]} ${r[i % 20]}`);
  for (let i = 0; i < 100; i++) n.push(`Novice ${r[i % 20]}`);
  return n;
})();

export function emptyAttributePoints(): AttributePoints {
  return {
    Strength: 0, Intellect: 0, Vitality: 0, Dexterity: 0,
    Endurance: 0, Wisdom: 0, Agility: 0, Tactics: 0,
  };
}

export function totalPointsSpent(points: AttributePoints): number {
  return ATTRIBUTE_NAMES.reduce((a, k) => a + (points[k] || 0), 0);
}

export function calculateStats(points: AttributePoints): StatBlock {
  const stats: StatBlock = { ...BASE_STATS };
  const tacticsPoints = points.Tactics || 0;

  for (const attr of ATTRIBUTE_NAMES) {
    const pts = points[attr] || 0;
    if (pts <= 0) continue;
    const def = ATTRIBUTE_DEFINITIONS[attr];
    for (const [key, gain] of Object.entries(def.gains)) {
      if (stats[key] !== undefined) stats[key] += gain.value * pts;
    }
  }

  if (tacticsPoints > 0) {
    const tacticsBonus = tacticsPoints * 0.5;
    for (const key of Object.keys(stats)) {
      if (key !== "health" && key !== "mana" && key !== "stamina") {
        stats[key] *= 1 + tacticsBonus / 100;
      }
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

export function calculateBuildScore(points: AttributePoints, stats: StatBlock): number {
  if (totalPointsSpent(points) < TOTAL_POINTS) return 0;
  const combatPower = calculateCombatPower(stats);
  const score = (combatPower / 6000) * 100;
  const norm = (k: AttributeName) => (points[k] || 0) / TOTAL_POINTS;
  const synergy = Math.max(
    norm("Strength") + norm("Vitality") + norm("Endurance"),
    norm("Intellect") + norm("Wisdom") + norm("Tactics"),
    norm("Dexterity") + norm("Agility") + norm("Strength"),
    norm("Tactics") + norm("Endurance") + norm("Wisdom"),
  ) * 20;
  return Math.min(100, score + synergy);
}

export function getRankFromScore(score: number): number {
  const maxRank = 300;
  return Math.max(1, Math.floor(maxRank - score * 2.8));
}

export interface ClassResult {
  name: string;
  tier: string;
  description: string;
  className: string;
  score: number;
  combatPower: number;
  rank: number;
  complete: boolean;
}

export function detectClass(points: AttributePoints): ClassResult {
  if (totalPointsSpent(points) < TOTAL_POINTS) {
    return {
      name: "...", tier: "Unclassified",
      description: "Spend all 160 points to reveal your class rank.",
      className: "unclassified", score: 0, combatPower: 0, rank: 300, complete: false,
    };
  }
  const stats = calculateStats(points);
  const score = calculateBuildScore(points, stats);
  const rank = getRankFromScore(score);
  const tier = CLASS_TIERS.find((t) => rank >= t.minRank && rank <= t.maxRank) ?? CLASS_TIERS[CLASS_TIERS.length - 1];
  const name = CLASS_NAMES[rank - 1] || "Unknown Entity";
  return {
    name, tier: `${tier.name} (Rank ${rank})`, description: tier.desc,
    className: tier.className, score, combatPower: calculateCombatPower(stats), rank, complete: true,
  };
}

export function buildRatingLetter(combatPower: number): string {
  if (combatPower >= 5500) return "S";
  if (combatPower >= 4500) return "A";
  if (combatPower >= 3500) return "B";
  if (combatPower >= 2500) return "C";
  if (combatPower >= 1500) return "D";
  return "F";
}

export function buildAdvice(combatPower: number): string {
  if (combatPower < 3000) return "Low combat effectiveness. Try focusing on synergy stats.";
  if (combatPower > 5000) return "Excellent build efficiency!";
  return "Solid build. Consider specializing further for higher tiers.";
}

export function prettyStatLabel(key: string): string {
  return key.replace(/([A-Z])/g, " $1").trim().replace(/^./, (c) => c.toUpperCase());
}

export function formatStatValue(key: string, stats: StatBlock): string {
  const v = stats[key] || 0;
  return PERCENTAGE_STATS.has(key) ? v.toFixed(2) : String(Math.floor(v));
}
