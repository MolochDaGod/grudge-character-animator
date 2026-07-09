import {
  applyMasteryBonusesToStats,
  calculateStatsFromAttributes,
  calculateCombatPower,
  PERCENTAGE_STATS,
  type MasteryBonusTotals,
} from "@workspace/game-content";

export { calculateCombatPower, PERCENTAGE_STATS as PCT_STATS };

export function calculateStats(
  attributePoints: Record<string, number>,
  masteryBonuses?: Partial<MasteryBonusTotals>,
): Record<string, number> {
  const s = calculateStatsFromAttributes(attributePoints);
  if (masteryBonuses) applyMasteryBonusesToStats(s, masteryBonuses);
  return s;
}

export function buildRating(cp: number): { letter: string; color: string } {
  if (cp > 5400) return { letter: "S+", color: "#fbbf24" };
  if (cp > 4800) return { letter: "S", color: "#fbbf24" };
  if (cp > 4200) return { letter: "A", color: "#a855f7" };
  if (cp > 3600) return { letter: "B", color: "#6ec96e" };
  if (cp > 3000) return { letter: "C", color: "#f5e2c1" };
  if (cp > 2400) return { letter: "D", color: "#d89040" };
  return { letter: "F", color: "#d45050" };
}

export function buildTier(cp: number): { name: string; color: string } {
  if (cp > 5400) return { name: "Legendary", color: "#89f7fe" };
  if (cp > 4800) return { name: "Warlord", color: "#f97316" };
  if (cp > 4200) return { name: "Epic", color: "#a855f7" };
  if (cp > 3000) return { name: "Hero", color: "#3b82f6" };
  return { name: "Normal", color: "#9ca3af" };
}

export function fmtStat(key: string, v: number): string {
  if (PERCENTAGE_STATS.has(key)) return v.toFixed(2) + "%";
  return Math.floor(v).toLocaleString();
}