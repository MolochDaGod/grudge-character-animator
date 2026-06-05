import {
  ATTRIBUTE_NAMES, ATTRIBUTE_DEFINITIONS, TOTAL_POINTS,
  type AttributePoints, type AttributeName, totalPointsSpent,
} from "../../types/grudgeStats";
import { ATTRIBUTE_ICON } from "./selectorIcons";

interface Props {
  points: AttributePoints;
  onChange: (points: AttributePoints) => void;
  onReset: () => void;
}

const PRESETS: Record<string, Partial<AttributePoints>> = {
  Tank: { Vitality: 45, Endurance: 45, Strength: 30, Tactics: 20, Wisdom: 20 },
  Bruiser: { Strength: 50, Vitality: 35, Dexterity: 25, Endurance: 25, Tactics: 25 },
  Caster: { Intellect: 55, Wisdom: 40, Tactics: 30, Vitality: 20, Endurance: 15 },
  Assassin: { Dexterity: 50, Agility: 45, Strength: 25, Tactics: 25, Endurance: 15 },
};

export function AttributeAllocator({ points, onChange, onReset }: Props) {
  const spent = totalPointsSpent(points);
  const remaining = TOTAL_POINTS - spent;

  const set = (attr: AttributeName, value: number) => {
    const others = spent - (points[attr] || 0);
    const clamped = Math.max(0, Math.min(value, TOTAL_POINTS - others));
    onChange({ ...points, [attr]: clamped });
  };

  const applyPreset = (preset: Partial<AttributePoints>) => {
    const next = { ...points };
    for (const k of ATTRIBUTE_NAMES) next[k] = 0;
    let used = 0;
    for (const k of ATTRIBUTE_NAMES) {
      const want = preset[k] ?? 0;
      const give = Math.min(want, TOTAL_POINTS - used);
      next[k] = give;
      used += give;
    }
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <div className="font-display text-sm font-bold text-ember-glow">Attributes</div>
        <div className="flex items-center gap-2">
          <span className={`font-mono text-xs px-2 py-0.5 rounded ${remaining === 0 ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-200"}`}>
            {spent} / {TOTAL_POINTS}
          </span>
          <button
            onClick={onReset}
            className="text-[10px] uppercase tracking-wider text-slate-400 hover:text-amber-200 transition-colors"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {Object.entries(PRESETS).map(([name, preset]) => (
          <button
            key={name}
            onClick={() => applyPreset(preset)}
            className="text-[10px] font-display px-2 py-1 rounded rpg-chip text-amber-100 hover:brightness-125 transition"
          >
            {name}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {ATTRIBUTE_NAMES.map((attr) => {
          const def = ATTRIBUTE_DEFINITIONS[attr];
          const value = points[attr] || 0;
          const Icon = ATTRIBUTE_ICON[attr];
          return (
            <div key={attr} className="flex items-center gap-2">
              <span className="w-5 flex justify-center" title={def.fullDescription}>
                <Icon className="w-4 h-4" style={{ color: def.color }} />
              </span>
              <span className="w-20 text-[11px] font-display" style={{ color: def.color }}>{attr}</span>
              <input
                type="range"
                min={0}
                max={TOTAL_POINTS}
                value={value}
                onChange={(e) => set(attr, Number(e.target.value))}
                className="flex-1 h-1.5 accent-amber-400 cursor-pointer"
                style={{ accentColor: def.color }}
              />
              <div className="flex items-center gap-0.5">
                <button
                  onClick={() => set(attr, value - 1)}
                  className="w-5 h-5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs leading-none"
                >−</button>
                <span className="w-7 text-center font-mono text-xs text-amber-100">{value}</span>
                <button
                  onClick={() => set(attr, value + 1)}
                  disabled={remaining <= 0}
                  className="w-5 h-5 rounded bg-slate-800 text-slate-300 hover:bg-slate-700 disabled:opacity-30 text-xs leading-none"
                >+</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
