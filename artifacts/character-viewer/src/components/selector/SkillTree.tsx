import { useState } from "react";
import { Info } from "lucide-react";
import {
  type GrudgeClass, type SkillDef,
} from "../../types/grudgeClasses";
import { skillIcon } from "./selectorIcons";
import { ClassKitPanel } from "./ClassKitPanel";

interface Props {
  cls: GrudgeClass;
  /** Kept for API compatibility — not used when readOnly. */
  picks?: unknown;
  /** @deprecated Skills are informational only; clicks no-op. */
  onToggle?: (tierLvl: number, skillName: string, maxPicks: number) => void;
  /** When true (default), skills are catalog-only — not selectable. */
  readOnly?: boolean;
  /** Studio: click fires the skill on the mixer + VFX seam. */
  onFire?: (skill: SkillDef) => void;
}

/**
 * Class skill tree — compact rows for Foundry create.
 * One container row per level:  Lv X  ·  icon · icon · icon
 */
export function SkillTree({ cls, readOnly = true, onFire }: Props) {
  const [focus, setFocus] = useState<SkillDef | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2 rounded-md border border-sky-500/25 bg-sky-500/10 px-3 py-2">
        <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-relaxed text-sky-100/85 font-display tracking-wide">
          <span className="font-bold text-sky-100">{cls.name}</span> skill tree
          {onFire
            ? " — click a skill to play it on the mixer and fire SkillAPI VFX."
            : " — reference only. Unlock skills in play; no picks at create."}
        </p>
      </div>

      {cls.kit && <ClassKitPanel kit={cls.kit} color={cls.color} />}

      <div className="rounded-lg border border-amber-500/15 bg-slate-950/50 overflow-hidden">
        <div className="flex flex-col divide-y divide-amber-500/10">
          {cls.tiers.map((tier) => (
            <div
              key={`${tier.lvl}-${tier.label}`}
              className="flex items-center gap-2.5 px-2.5 py-2 min-h-[44px]"
            >
              <div className="shrink-0 w-14 flex flex-col leading-none">
                <span className="font-mono text-[11px] font-bold text-amber-200">
                  Lv {tier.lvl}
                </span>
                <span className="text-[8px] uppercase tracking-wide text-slate-500 mt-0.5">
                  {tier.auto ? "core" : tier.label}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
                {tier.skills.map((skill) => (
                  <SkillIconChip
                    key={skill.id || skill.n}
                    skill={skill}
                    color={cls.color}
                    auto={!!tier.auto}
                    active={focus?.n === skill.n}
                    onFocus={() => setFocus(skill)}
                    onFire={onFire ? () => onFire(skill) : undefined}
                    readOnly={readOnly}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {focus && (
          <div className="px-3 py-2 border-t border-amber-500/15 bg-black/40">
            <div className="font-display text-xs font-bold text-amber-100">{focus.n}</div>
            <p className="text-[10px] text-slate-400 mt-0.5 leading-snug line-clamp-3">
              {focus.d}
            </p>
            {Object.keys(focus.stats || {}).length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {Object.entries(focus.stats).slice(0, 6).map(([k, v]) => (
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
      </div>
    </div>
  );
}

function SkillIconChip({
  skill,
  color,
  auto,
  active,
  onFocus,
  onFire,
  readOnly,
}: {
  skill: SkillDef;
  color: string;
  auto: boolean;
  active?: boolean;
  onFocus: () => void;
  onFire?: () => void;
  readOnly: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const Icon = skillIcon(skill.n);
  return (
    <button
      type="button"
      title={skill.d}
      onMouseEnter={onFocus}
      onFocus={onFocus}
      onClick={() => {
        onFocus();
        onFire?.();
      }}
      disabled={!readOnly && false}
      className={`w-10 h-10 rounded-md overflow-hidden flex items-center justify-center bg-slate-950 border shrink-0 transition ${
        active
          ? "border-amber-400/70 ring-1 ring-amber-400/35"
          : "border-amber-500/15 hover:border-amber-400/40"
      }`}
      style={{
        boxShadow: auto || active ? `inset 0 0 8px ${color}33` : undefined,
      }}
    >
      {skill.icon && !broken ? (
        <img
          src={skill.icon}
          alt={skill.n}
          loading="lazy"
          onError={() => setBroken(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Icon className="w-5 h-5" style={{ color }} />
      )}
    </button>
  );
}
