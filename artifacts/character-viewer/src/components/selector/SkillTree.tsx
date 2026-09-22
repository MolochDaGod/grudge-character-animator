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
 * Class skill tree — compact rows for Foundry create.
 * One container row per level:  Lv X  ·  icon · icon · icon
 * (no large multi-line skill cards stacked by tier).
 */
export function SkillTree({ cls, readOnly = true }: Props) {
  const [focus, setFocus] = useState<SkillDef | null>(null);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-start gap-2 rounded-md border border-sky-500/25 bg-sky-500/10 px-3 py-2">
        <Info className="w-4 h-4 text-sky-300 shrink-0 mt-0.5" />
        <p className="text-[11px] leading-relaxed text-sky-100/85 font-display tracking-wide">
          <span className="font-bold text-sky-100">{cls.name}</span> skill tree — reference only.
          Unlock skills in play; no picks at create.
        </p>
      </div>

      {cls.kit && (
        <div className="rounded-lg border border-amber-500/20 bg-slate-950/60 p-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <KitChip
              k="F"
              title={cls.kit.level0.name}
              sub={`L0 · ${cls.kit.level0.effect}`}
              hint={cls.kit.level0.description}
              color={cls.color}
            />
            <KitChip
              k="R"
              title={cls.kit.classItem.label}
              sub={`Class item · ${cls.kit.classItem.weaponType}`}
              hint={cls.kit.classItem.hint}
              color={cls.color}
            />
            <KitChip
              k="1–5"
              title={cls.kit.uniqueWeapon.label}
              sub={`Unique · ${cls.kit.uniqueWeapon.weaponType}`}
              hint={cls.kit.uniqueWeapon.hint}
              color={cls.color}
            />
          </div>
          <div>
            <div className="text-[9px] uppercase tracking-wider text-amber-200/60 mb-1.5">Starting kit (T0)</div>
            <div className="flex flex-wrap gap-1.5">
              {cls.kit.startingKit.map((item) => (
                <span
                  key={item.id}
                  title={`${item.name} · ${item.slot.replace("_", " ")}`}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-amber-500/20 bg-black/40"
                >
                  <img src={item.iconUrl} alt="" className="w-6 h-6 object-contain" />
                  <span className="text-[10px] text-amber-100 font-display">{item.name}</span>
                  <span className="text-[8px] uppercase tracking-wide text-slate-500">{item.slot === "off_hand" ? "off" : "main"}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="rounded-lg border border-amber-500/15 bg-slate-950/50 overflow-hidden">
        <div className="flex flex-col divide-y divide-amber-500/10">
          {cls.tiers.map((tier) => (
            <div
              key={tier.lvl}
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
                    key={skill.n}
                    skill={skill}
                    color={cls.color}
                    auto={!!tier.auto}
                    active={focus?.n === skill.n}
                    onFocus={() => setFocus(skill)}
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
          </div>
        )}
      </div>
    </div>
  );
}

function KitChip({
  k,
  title,
  sub,
  hint,
  color,
}: {
  k: string;
  title: string;
  sub: string;
  hint: string;
  color: string;
}) {
  return (
    <div
      className="rounded-md border border-amber-500/15 bg-black/35 px-2.5 py-2"
      title={hint}
      style={{ boxShadow: `inset 0 0 10px ${color}22` }}
    >
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-[10px] font-bold text-amber-200 px-1 rounded bg-amber-500/15">{k}</span>
        <span className="font-display text-xs font-bold text-amber-50 truncate">{title}</span>
      </div>
      <div className="text-[9px] uppercase tracking-wide text-slate-500 mt-0.5">{sub}</div>
    </div>
  );
}

function SkillIconChip({
  skill,
  color,
  auto,
  active,
  onFocus,
  readOnly,
}: {
  skill: SkillDef;
  color: string;
  auto: boolean;
  active?: boolean;
  onFocus: () => void;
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
      onClick={onFocus}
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
