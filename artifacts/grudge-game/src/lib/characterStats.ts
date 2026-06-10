import {
  effectivePoints,
  applyMasteryBonusesToStats,
  type MasteryBonusTotals,
} from "@workspace/game-content";
import { BASE_STATS, ATTR_DEFS } from "@/pages/PanelData";

/* ============================================================================
 * Character stat engine — the single source of truth for turning allocated
 * attribute points into the 37 derived combat stats, a combat-power score, and
 * a build rating. Shared between the Main Panel (/game/panel) and the Character
 * panel (/game/character) so both compute identical numbers.
 * ========================================================================== */

/** Stats rendered as percentages rather than flat integers. */
export const PCT_STATS = new Set<string>([
  "attackSpeed", "accuracy", "criticalChance", "criticalDamage", "block",
  "blockEffect", "evasion", "resistance", "drainHealth", "damageReduction",
  "movementSpeed", "cooldownReduction", "armorPenetration", "blockPenetration",
  "ccResistance", "spellblock", "defenseBreak", "spellAccuracy", "cdrResist",
  "defenseBreakResist", "bleedResist", "statusEffect", "dodge", "reflexTime",
  "criticalEvasion", "fallDamage", "comboCooldownRed", "stagger", "abilityCost",
]);

/**
 * Apply every attribute's per-point gains (plus Tactics' global multiplier).
 *
 * Per the GRUDGE stats guide, allocated points suffer diminishing returns:
 * full value for the first 25, half for 26–50, a quarter beyond 50. We run each
 * attribute's points through the shared `effectivePoints` so the panels and any
 * future combat resolution agree on the exact same curve.
 */
export function calculateStats(
  attributePoints: Record<string, number>,
  masteryBonuses?: Partial<MasteryBonusTotals>,
): Record<string, number> {
  const s = { ...BASE_STATS } as Record<string, number>;
  for (const [attr, pts] of Object.entries(attributePoints)) {
    const def = ATTR_DEFS[attr as keyof typeof ATTR_DEFS];
    if (!def || pts <= 0) continue;
    const eff = effectivePoints(pts);
    for (const [key, per] of Object.entries(def.gains)) {
      if (s[key] !== undefined) s[key] += per * eff;
    }
  }
  const tac = attributePoints.Tactics || 0;
  if (tac > 0) {
    const mult = 1 + (effectivePoints(tac) * 0.5) / 100;
    for (const key of Object.keys(s)) {
      if (key !== "health" && key !== "mana" && key !== "stamina") s[key] *= mult;
    }
  }
  // Weapon-mastery talents fold in AFTER attributes (their own system, not
  // scaled by Tactics) so allocating mastery points measurably moves combat
  // power. The bonus→stat mapping is owned by game-content (single source).
  if (masteryBonuses) applyMasteryBonusesToStats(s, masteryBonuses);
  return s;
}

/** Aggregate offensive / defensive / utility stats into one comparable score. */
export function calculateCombatPower(s: Record<string, number>): number {
  const ehp = s.health * (1 + s.defense / 100) * (1 + s.resistance / 100);
  const dps = (s.damage + 10) * (1 + (s.criticalChance / 100) * (s.criticalDamage / 100)) * (1 + s.attackSpeed / 100);
  const util = s.cooldownReduction * 2 + s.manaRegen * 10 + s.movementSpeed * 2;
  return Math.floor(ehp * 0.4 + dps * 2.5 + util * 5);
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
  if (PCT_STATS.has(key)) return v.toFixed(2) + "%";
  return Math.floor(v).toLocaleString();
}
