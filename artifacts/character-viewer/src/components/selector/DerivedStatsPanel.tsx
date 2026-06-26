import {
  type AttributePoints, calculateStats, calculateCombatPower, detectClass,
  buildRatingLetter, buildAdvice, TIER_COLORS, PERCENTAGE_STATS,
  prettyStatLabel, STAT_DESCRIPTIONS,
} from "../../types/grudgeStats";

interface Props {
  points: AttributePoints;
}

// Curated groupings for a readable derived-stats sheet.
const GROUPS: { title: string; keys: string[] }[] = [
  { title: "Vitals", keys: ["health", "mana", "stamina", "healthRegen", "manaRegen"] },
  { title: "Offense", keys: ["damage", "criticalChance", "criticalDamage", "attackSpeed", "accuracy", "armorPenetration", "drainHealth"] },
  { title: "Defense", keys: ["defense", "resistance", "armor", "block", "blockEffect", "damageReduction", "evasion"] },
  { title: "Utility", keys: ["movementSpeed", "cooldownReduction", "abilityCost", "ccResistance", "spellAccuracy"] },
];

export function DerivedStatsPanel({ points }: Props) {
  const stats = calculateStats(points);
  const combatPower = calculateCombatPower(stats);
  const result = detectClass(points);
  const rating = buildRatingLetter(combatPower);
  const tierColor = TIER_COLORS[result.className] ?? TIER_COLORS.unclassified;

  return (
    <div className="flex flex-col gap-3">
      {/* Class detection banner */}
      <div
        className="rounded-lg border p-3"
        style={{ borderColor: `${tierColor}66`, background: `linear-gradient(180deg, ${tierColor}1a, transparent)` }}
      >
        <div className="text-[9px] uppercase tracking-[0.2em] text-slate-400">Detected Class</div>
        <div className="font-display text-lg font-bold leading-tight" style={{ color: tierColor }}>
          {result.name}
        </div>
        <div className="text-[11px] text-amber-100/70">{result.tier}</div>
        <div className="text-[10px] text-slate-400 mt-0.5">{result.description}</div>
      </div>

      {/* Combat power + rating */}
      <div className="grid grid-cols-3 gap-2">
        <Metric label="Combat Power" value={combatPower.toLocaleString()} accent="#f59e0b" />
        <Metric label="Rating" value={rating} accent={ratingColor(rating)} big />
        <Metric label="Build Score" value={result.complete ? `${Math.round(result.score)}` : "—"} accent="#22c55e" />
      </div>
      <div className="text-[10px] text-slate-400 italic px-1">{buildAdvice(combatPower)}</div>

      {/* Derived stat sheet */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {GROUPS.map((g) => (
          <div key={g.title} className="rounded-lg border border-amber-500/10 bg-slate-950/40 p-2">
            <div className="font-display text-[11px] font-bold text-amber-200/80 mb-1">{g.title}</div>
            <div className="flex flex-col gap-0.5">
              {g.keys.map((k) => {
                const v = stats[k] ?? 0;
                const display = PERCENTAGE_STATS.has(k) ? `${v.toFixed(1)}%` : Math.floor(v).toLocaleString();
                return (
                  <div key={k} className="flex justify-between text-[10px]" title={STAT_DESCRIPTIONS[k]}>
                    <span className="text-slate-400">{prettyStatLabel(k)}</span>
                    <span className="font-mono text-amber-100">{display}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Metric({ label, value, accent, big }: { label: string; value: string; accent: string; big?: boolean }) {
  return (
    <div className="rounded-lg border border-amber-500/10 bg-slate-950/50 p-2 text-center">
      <div className="text-[8px] uppercase tracking-wider text-slate-400">{label}</div>
      <div className={`font-display font-bold ${big ? "text-2xl" : "text-base"}`} style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}

function ratingColor(letter: string): string {
  switch (letter) {
    case "S": return "#89f7fe";
    case "A": return "#a855f7";
    case "B": return "#3b82f6";
    case "C": return "#22c55e";
    case "D": return "#f59e0b";
    default: return "#9ca3af";
  }
}
