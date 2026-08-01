/**
 * Right-panel skill catalog for Foundry create.
 * Display only — L1 new heroes do not pick skills or spend attribute points.
 * Icons: CDN art when available, lucide fallback always (never blank).
 */
import { useState } from "react";
import type { GrudgeClass, SkillDef } from "../../types/grudgeClasses";
import { skillIcon, ATTRIBUTE_ICON } from "./selectorIcons";
import {
  ATTRIBUTE_NAMES,
  ATTRIBUTE_DEFINITIONS,
  type AttributePoints,
} from "../../types/grudgeStats";

/** Flat L1 starting points — not user-allocated at create. */
export const L1_BASE_ATTRIBUTES: AttributePoints = {
  Strength: 10,
  Intellect: 10,
  Vitality: 10,
  Dexterity: 10,
  Endurance: 10,
  Wisdom: 10,
  Agility: 10,
  Tactics: 10,
};

interface Props {
  cls: GrudgeClass;
  /** Show only first-tier / core skills as "start with" */
  startingOnly?: boolean;
}

export function ClassSkillsPreview({ cls, startingOnly = false }: Props) {
  const tiers = startingOnly
    ? cls.tiers.filter((t) => t.auto || t.lvl <= 1)
    : cls.tiers;

  return (
    <div className="flex flex-col gap-3 min-h-0 h-full overflow-y-auto">
      <div className="text-center">
        <div className="font-display text-lg tracking-[0.15em] text-amber-100">
          {cls.name.toUpperCase()}
        </div>
        <div className="text-[11px] text-slate-400 mt-0.5">{cls.role}</div>
        <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-[10px] font-mono text-emerald-200/90">
          Level 1 · new hero
        </div>
      </div>

      <p className="text-[10px] text-center text-slate-400 leading-relaxed px-1">
        Skills & attributes grow in play. Create with race, class, and name only.
      </p>

      {/* Base attributes (read-only display) */}
      <div className="rounded-lg border border-amber-500/20 bg-black/40 p-2">
        <div className="font-display text-[10px] uppercase tracking-wider text-amber-200/70 mb-2">
          Starting attributes
        </div>
        <div className="grid grid-cols-2 gap-1">
          {ATTRIBUTE_NAMES.map((attr) => {
            const Icon = ATTRIBUTE_ICON[attr];
            const def = ATTRIBUTE_DEFINITIONS[attr];
            const v = L1_BASE_ATTRIBUTES[attr] ?? 10;
            return (
              <div
                key={attr}
                className="flex items-center gap-1.5 px-1.5 py-1 rounded bg-slate-950/50"
                title={def.fullDescription}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: def.color }} />
                <span className="text-[10px] text-slate-300 flex-1 truncate">{attr}</span>
                <span className="font-mono text-[10px] text-amber-100">{v}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Skills with icons */}
      {tiers.map((tier) => (
        <div key={tier.lvl} className="rounded-lg border border-amber-500/15 bg-slate-950/40 overflow-hidden">
          <div className="flex items-center justify-between px-2 py-1 bg-amber-500/5 border-b border-amber-500/10">
            <span className="font-display text-[11px] font-bold text-amber-100">
              {tier.label}
            </span>
            <span className="font-mono text-[9px] text-slate-400">
              {tier.auto ? "core" : `Lv ${tier.lvl}+`}
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 p-2">
            {tier.skills.map((skill) => (
              <SkillIconCell key={skill.n} skill={skill} color={cls.color} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function SkillIconCell({ skill, color }: { skill: SkillDef; color: string }) {
  const [broken, setBroken] = useState(false);
  const Icon = skillIcon(skill.n);
  const showImg = Boolean(skill.icon) && !broken;

  return (
    <div
      title={`${skill.n}: ${skill.d}`}
      className="flex flex-col items-center gap-1 p-1.5 rounded-md border border-amber-500/10 bg-slate-900/50 hover:border-amber-400/30 transition"
    >
      <div
        className="w-11 h-11 rounded-md overflow-hidden flex items-center justify-center bg-slate-950 ring-1"
        style={{ boxShadow: `inset 0 0 0 1px ${color}44` }}
      >
        {showImg ? (
          <img
            src={skill.icon}
            alt={skill.n}
            loading="lazy"
            className="w-full h-full object-cover"
            onError={() => setBroken(true)}
          />
        ) : (
          <Icon className="w-6 h-6" style={{ color }} strokeWidth={1.75} />
        )}
      </div>
      <span className="text-[9px] font-display text-center text-amber-100/85 leading-tight line-clamp-2 w-full">
        {skill.n}
      </span>
    </div>
  );
}
