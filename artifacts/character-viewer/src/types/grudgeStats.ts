// GRUDGE Warlords — character stat types + class detection UI.
// Canonical attribute gains / DR math live in @workspace/game-content.

export {
  TOTAL_POINTS,
  ATTRIBUTE_NAMES,
  ATTRIBUTE_DEFINITIONS,
  ATTR_DEFS,
  BASE_STATS,
  STAT_DESCRIPTIONS,
  PERCENTAGE_STATS,
  emptyAttributePoints,
  totalPointsSpent,
  calculateStatsFromAttributes as calculateStats,
  calculateCombatPower,
  prettyStatLabel,
  formatStatValue,
  type AttributeName,
  type AttributePoints,
  type AttributeGain,
  type AttributeDefinition,
  type StatBlock,
} from "@workspace/game-content";

import {
  TOTAL_POINTS,
  ATTRIBUTE_NAMES,
  calculateStatsFromAttributes,
  calculateCombatPower,
  totalPointsSpent,
  type AttributeName,
  type AttributePoints,
  type StatBlock,
} from "@workspace/game-content";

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
  const stats = calculateStatsFromAttributes(points);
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