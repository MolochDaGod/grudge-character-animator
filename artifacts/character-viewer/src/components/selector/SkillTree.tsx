import { useState } from "react";
import { Check } from "lucide-react";
import {
  type GrudgeClass, type SkillDef, type ClassPicks,
} from "../../types/grudgeClasses";
import { skillIcon } from "./selectorIcons";

interface Props {
  cls: GrudgeClass;
  picks: ClassPicks;
  onToggle: (tierLvl: number, skillName: string, maxPicks: number) => void;
}

export function SkillTree({ cls, picks, onToggle }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {cls.tiers.map((tier) => {
        const chosen = tier.auto ? tier.skills.map((s) => s.n) : (picks[tier.lvl] ?? []);
        return (
          <div key={tier.lvl} className="rounded-lg border border-amber-500/15 bg-slate-950/50 overflow-hidden">
            <div className="flex items-center justify-between px-3 py-1.5 bg-amber-500/5 border-b border-amber-500/10">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200">
                  Lv {tier.lvl}
                </span>
                <span className="font-display text-xs font-bold text-amber-100">{tier.label}</span>
              </div>
              <span className={`text-[9px] uppercase tracking-wider ${tier.auto ? "text-emerald-300/70" : "text-amber-200/50"}`}>
                {tier.auto ? "auto" : tier.hint}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 p-2">
              {tier.skills.map((skill) => (
                <SkillCard
                  key={skill.n}
                  skill={skill}
                  color={cls.color}
                  auto={!!tier.auto}
                  picked={chosen.includes(skill.n)}
                  onClick={() => !tier.auto && onToggle(tier.lvl, skill.n, tier.picks)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SkillCard({
  skill, color, auto, picked, onClick,
}: {
  skill: SkillDef; color: string; auto: boolean; picked: boolean; onClick: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const Icon = skillIcon(skill.n);
  return (
    <button
      onClick={onClick}
      disabled={auto}
      title={skill.d}
      className={`group relative flex items-start gap-2 rounded-md border p-2 text-left transition-all ${
        auto ? "cursor-default" : "cursor-pointer"
      } ${
        picked
          ? "bg-amber-500/10"
          : "bg-slate-900/40 border-amber-500/10 hover:border-amber-400/40 hover:bg-slate-900/70"
      }`}
      style={picked ? { borderColor: color, boxShadow: `0 0 12px ${color}44` } : {}}
    >
      <div
        className="w-10 h-10 flex-shrink-0 rounded-md bg-slate-950/80 flex items-center justify-center overflow-hidden ring-1"
        style={{ borderColor: color, boxShadow: picked ? `inset 0 0 8px ${color}55` : undefined }}
      >
        {skill.icon && !broken ? (
          <img src={skill.icon} alt={skill.n} loading="lazy" onError={() => setBroken(true)} className="w-full h-full object-cover" />
        ) : (
          <Icon className="w-5 h-5" style={{ color }} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className={`font-display text-[11px] font-bold truncate ${picked ? "text-ember-glow" : "text-amber-100/80"}`}>
            {skill.n}
          </span>
          {picked && (
            <Check className="w-3 h-3 flex-shrink-0" style={{ color }} />
          )}
        </div>
        <div className="text-[9px] text-slate-400 leading-tight line-clamp-2">{skill.d}</div>
        <div className="mt-1 flex flex-wrap gap-1">
          {Object.entries(skill.stats).slice(0, 4).map(([k, v]) => (
            <span key={k} className="text-[8px] font-mono px-1 rounded bg-slate-800/80 text-slate-300">
              {k}:{String(v)}
            </span>
          ))}
        </div>
      </div>
    </button>
  );
}
