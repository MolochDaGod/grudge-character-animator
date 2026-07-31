import { useState } from "react";
import { Info } from "lucide-react";
import {
  type GrudgeClass, type SkillDef, type ClassPicks,
} from "../../types/grudgeClasses";
import { skillIcon } from "./selectorIcons";

interface Props {
  cls: GrudgeClass;
  /** Kept for API compatibility — not used when readOnly. */
  picks?: ClassPicks;
  /** @deprecated Skills are informational only; clicks no-op. */
  onToggle?: (tierLvl: number, skillName: string, maxPicks: number) => void;
  /** When true (default), skills are catalog-only — not selectable. */
  readOnly?: boolean;
}

/**
 * Class skill tree — informational catalog for Foundry create.
 * Skills are not pickable at create; players unlock them in play.
 */
export function SkillTree({ cls, readOnly = true }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start gap-2 rounded-md border border-sky-500/25 bg-sky-500/10 px-3 py-2">
        <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-relaxed text-sky-100/85 font-display tracking-wide">
          <span className="font-bold text-sky-100">{cls.name}</span> skill tree — reference only.
          All class skills unlock through play. No token or skill picks required to create.
        </p>
      </div>
      {cls.tiers.map((tier) => (
        <div key={tier.lvl} className="rounded-lg border border-amber-500/15 bg-slate-950/50 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-1.5 bg-amber-500/5 border-b border-amber-500/10">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-200">
                Lv {tier.lvl}
              </span>
              <span className="font-display text-xs font-bold text-amber-100">{tier.label}</span>
            </div>
            <span className="text-[9px] uppercase tracking-wider text-slate-400">
              {tier.auto ? "core" : "learnable"}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 p-2">
            {tier.skills.map((skill) => (
              <SkillCard
                key={skill.n}
                skill={skill}
                color={cls.color}
                auto={!!tier.auto}
                readOnly={readOnly}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function SkillCard({
  skill, color, auto, readOnly,
}: {
  skill: SkillDef; color: string; auto: boolean; readOnly: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const Icon = skillIcon(skill.n);
  return (
    <div
      title={skill.d}
      className={`group relative flex items-start gap-2 rounded-md border p-2 text-left bg-slate-900/40 border-amber-500/10 ${
        readOnly ? "cursor-default" : "cursor-default"
      }`}
      style={{ boxShadow: auto ? `inset 0 0 10px ${color}22` : undefined }}
    >
      <div
        className="w-10 h-10 flex-shrink-0 rounded-md bg-slate-950/80 flex items-center justify-center overflow-hidden ring-1"
        style={{ borderColor: color }}
      >
        {skill.icon && !broken ? (
          <img src={skill.icon} alt={skill.n} loading="lazy" onError={() => setBroken(true)} className="w-full h-full object-cover" />
        ) : (
          <Icon className="w-5 h-5" style={{ color }} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1">
          <span className="font-display text-[11px] font-bold truncate text-amber-100/90">
            {skill.n}
          </span>
          {auto && (
            <span className="text-[8px] uppercase tracking-wider text-emerald-400/80">core</span>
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
    </div>
  );
}
