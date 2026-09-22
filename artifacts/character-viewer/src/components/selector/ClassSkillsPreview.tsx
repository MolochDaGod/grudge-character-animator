/**
 * Right-panel skill catalog for Foundry create.
 * Display only — L1 new heroes do not pick skills or spend attribute points.
 *
 * Starting attributes = race.baseStats + class.baseStats (canonical gameData tables).
 * Skill tree: one compact row per level (Lv X · icons).
 */
import { useMemo, useState } from "react";
import type { GrudgeClass, GrudgeRaceId, SkillDef } from "../../types/grudgeClasses";
import type { ClassId } from "../../types/grudgeClasses";
import { ClassKitPanel } from "./ClassKitPanel";
import { ATTRIBUTE_ICON, skillIcon } from "./selectorIcons";
import {
  ATTRIBUTE_NAMES,
  ATTRIBUTE_DEFINITIONS,
  type AttributePoints,
} from "../../types/grudgeStats";
import {
  getStartingAttributes,
  attributeTotal,
  isPrimaryAttr,
} from "../../lib/startingAttributes";

/** @deprecated Use getStartingAttributes({ raceId, classId }) — flat 10s were wrong. */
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
  raceId?: GrudgeRaceId | string | null;
  /** Show only first-tier / core skills as "start with" */
  startingOnly?: boolean;
}

export function ClassSkillsPreview({
  cls,
  raceId,
  startingOnly = false,
}: Props) {
  const tiers = startingOnly
    ? cls.tiers.filter((t) => t.auto || t.lvl <= 1)
    : cls.tiers;

  const [focus, setFocus] = useState<SkillDef | null>(null);

  const attrs = useMemo(
    () =>
      getStartingAttributes({
        raceId: raceId ?? null,
        classId: cls.id as ClassId,
        harvestMode: false,
      }),
    [raceId, cls.id],
  );

  const total = attributeTotal(attrs);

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
        Starting stats = race + class kit. Skills unlock in play — no point spend at create.
      </p>

      {/* Starting attributes — race + class canonical */}
      <div className="rounded-lg border border-amber-500/20 bg-black/40 p-2">
        <div className="flex items-center justify-between mb-2">
          <span className="font-display text-[10px] uppercase tracking-wider text-amber-200/70">
            Starting attributes
          </span>
          <span className="font-mono text-[9px] text-slate-500">
            {raceId ? String(raceId) : "—"} + {cls.id} · Σ{total}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1">
          {ATTRIBUTE_NAMES.map((attr) => {
            const Icon = ATTRIBUTE_ICON[attr];
            const def = ATTRIBUTE_DEFINITIONS[attr];
            const v = attrs[attr] ?? 0;
            const primary = isPrimaryAttr(attrs, attr);
            return (
              <div
                key={attr}
                className={`flex items-center gap-1.5 px-1.5 py-1 rounded ${
                  primary ? "bg-amber-500/10 ring-1 ring-amber-500/25" : "bg-slate-950/50"
                }`}
                title={def.fullDescription}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: def.color }} />
                <span className="text-[10px] text-slate-300 flex-1 truncate">{attr}</span>
                <span
                  className={`font-mono text-[10px] ${
                    v > 0 ? "text-amber-100 font-bold" : "text-slate-600"
                  }`}
                >
                  {v}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {cls.kit && <ClassKitPanel kit={cls.kit} color={cls.color} />}

      {/* Compact skill tree — one row per level */}
      <div className="rounded-lg border border-amber-500/20 bg-black/40 overflow-hidden">
        <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-amber-500/15 bg-amber-500/5">
          <span className="font-display text-[10px] uppercase tracking-wider text-amber-200/80">
            Class skill tree
          </span>
          <span className="text-[9px] text-slate-500 font-mono">
            {tiers.reduce((n, t) => n + t.skills.length, 0)} skills · info only
          </span>
        </div>

        <div className="flex flex-col divide-y divide-amber-500/10">
          {tiers.map((tier) => (
            <div
              key={`${tier.lvl}-${tier.label}`}
              className="flex items-center gap-2 px-2 py-1.5 min-h-[40px] hover:bg-amber-500/[0.04] transition-colors"
            >
              <div className="shrink-0 w-[3.25rem] flex flex-col items-start leading-none">
                <span className="font-mono text-[11px] font-bold text-amber-200">
                  Lv {tier.lvl}
                </span>
                <span className="text-[8px] uppercase tracking-wide text-slate-500 mt-0.5 truncate max-w-full">
                  {tier.auto ? "core" : tier.label}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                {tier.skills.map((skill) => (
                  <SkillIconChip
                    key={skill.n}
                    skill={skill}
                    color={cls.color}
                    active={focus?.n === skill.n}
                    onFocus={() => setFocus(skill)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {focus && (
          <div className="px-2.5 py-2 border-t border-amber-500/15 bg-slate-950/60">
            <div className="font-display text-[11px] font-bold text-amber-100 truncate">
              {focus.n}
            </div>
            <p className="text-[10px] text-slate-400 leading-snug mt-0.5 line-clamp-3">
              {focus.d}
            </p>
            {Object.keys(focus.stats || {}).length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {Object.entries(focus.stats)
                  .slice(0, 5)
                  .map(([k, v]) => (
                    <span
                      key={k}
                      className="text-[8px] font-mono px-1 py-0.5 rounded bg-slate-800/90 text-slate-300"
                    >
                      {k}:{String(v)}
                    </span>
                  ))}
              </div>
            )}
          </div>
        )}
        {!focus && (
          <div className="px-2.5 py-1.5 border-t border-amber-500/10 text-[9px] text-slate-500 text-center">
            Hover a skill icon for details
          </div>
        )}
      </div>
    </div>
  );
}

function SkillIconChip({
  skill,
  color,
  active,
  onFocus,
}: {
  skill: SkillDef;
  color: string;
  active?: boolean;
  onFocus: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const Icon = skillIcon(skill.n);
  const showImg = Boolean(skill.icon) && !broken;

  return (
    <button
      type="button"
      title={`${skill.n}: ${skill.d}`}
      onMouseEnter={onFocus}
      onFocus={onFocus}
      onClick={onFocus}
      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-md overflow-hidden flex items-center justify-center bg-slate-950 border transition shrink-0 ${
        active
          ? "border-amber-400/70 ring-1 ring-amber-400/40 scale-105"
          : "border-amber-500/15 hover:border-amber-400/40"
      }`}
      style={{ boxShadow: active ? `0 0 10px ${color}44` : undefined }}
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
        <Icon className="w-5 h-5" style={{ color }} strokeWidth={1.75} />
      )}
    </button>
  );
}
