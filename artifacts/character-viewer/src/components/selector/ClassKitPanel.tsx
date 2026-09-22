import { useState } from "react";
import type { FoundryClassKit, FoundryKitSkill, FoundryStarterItem } from "@workspace/game-content";

interface Props {
  kit: FoundryClassKit;
  color: string;
}

function statLine(item: FoundryStarterItem): string {
  const s = item.stats ?? {};
  const parts: string[] = [];
  if (s.damage) parts.push(`${s.damage} dmg`);
  if (s.block) parts.push(`${s.block} blk`);
  if (s.defense) parts.push(`${s.defense} def`);
  if (s.crit) parts.push(`${s.crit} crit`);
  if (s.combo) parts.push(`${s.combo} combo`);
  if (s.speed) parts.push(`${s.speed} spd`);
  return parts.join(" · ");
}

export function ClassKitPanel({ kit, color }: Props) {
  const [focus, setFocus] = useState<FoundryKitSkill | FoundryStarterItem | null>(null);
  const classSkills = kit.classItem.skills;
  const uniqueSkills = kit.uniqueWeapon.skills;
  const sameArts =
    classSkills.length === uniqueSkills.length &&
    classSkills.every((s, i) => s.id === uniqueSkills[i]?.id);

  return (
    <div className="rounded-lg border border-amber-500/20 bg-slate-950/60 p-3 space-y-2.5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <KitChip
          k="F"
          title={kit.level0.name}
          sub={`L0 · ${kit.level0.effect}`}
          hint={kit.level0.description}
          iconUrl={kit.level0.iconUrl}
          color={color}
        />
        <KitChip
          k="R"
          title={kit.classItem.label}
          sub={`Class item · ${kit.classItem.weaponType}`}
          hint={kit.classItem.hint}
          color={color}
        />
        <KitChip
          k="1–5"
          title={kit.uniqueWeapon.label}
          sub={`Unique · ${kit.uniqueWeapon.weaponType}`}
          hint={kit.uniqueWeapon.hint}
          color={color}
        />
      </div>

      <div>
        <div className="text-[9px] uppercase tracking-wider text-amber-200/60 mb-1.5">
          Starting kit (T0)
        </div>
        <div className="flex flex-wrap gap-1.5">
          {kit.startingKit.map((item) => (
            <button
              type="button"
              key={item.id}
              title={`${item.name} · ${item.slot.replace("_", " ")} · ${statLine(item)}`}
              onMouseEnter={() => setFocus(item)}
              onFocus={() => setFocus(item)}
              className="flex items-center gap-1.5 px-2 py-1 rounded-md border border-amber-500/20 bg-black/40 text-left"
            >
              <img src={item.iconUrl} alt="" className="w-6 h-6 object-contain" />
              <span className="min-w-0">
                <span className="block text-[10px] text-amber-100 font-display leading-tight">
                  {item.name}
                </span>
                <span className="block text-[8px] uppercase tracking-wide text-slate-500">
                  {item.slot === "off_hand" ? "off" : "main"} · {item.weaponType}
                  {statLine(item) ? ` · ${statLine(item)}` : ""}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <SkillRow
        label={`Class item arts · R · ${kit.classItem.label}`}
        skills={classSkills}
        color={color}
        onFocus={setFocus}
        activeId={focus && "id" in focus ? focus.id : null}
      />
      {!sameArts && (
        <SkillRow
          label={`Unique weapon · 1–5 · ${kit.uniqueWeapon.label}`}
          skills={uniqueSkills}
          color={color}
          onFocus={setFocus}
          activeId={focus && "id" in focus ? focus.id : null}
        />
      )}

      {focus && (
        <div className="px-2 py-1.5 rounded bg-black/40 border border-amber-500/10">
          <div className="font-display text-[11px] font-bold text-amber-100">
            {"name" in focus ? focus.name : ""}
          </div>
          <p className="text-[10px] text-slate-400 leading-snug mt-0.5">
            {"description" in focus ? focus.description : ""}
          </p>
          {"stats" in focus && focus.stats && (
            <div className="mt-1 flex flex-wrap gap-1">
              {Object.entries(focus.stats).map(([k, v]) =>
                v ? (
                  <span
                    key={k}
                    className="text-[8px] font-mono px-1 py-0.5 rounded bg-slate-800/90 text-slate-300"
                  >
                    {k}:{String(v)}
                  </span>
                ) : null,
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function SkillRow({
  label,
  skills,
  color,
  onFocus,
  activeId,
}: {
  label: string;
  skills: FoundryKitSkill[];
  color: string;
  onFocus: (s: FoundryKitSkill) => void;
  activeId: string | null;
}) {
  if (!skills.length) return null;
  return (
    <div>
      <div className="text-[9px] uppercase tracking-wider text-amber-200/60 mb-1.5">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {skills.map((s) => (
          <button
            type="button"
            key={s.id}
            title={`${s.name}: ${s.description}`}
            onMouseEnter={() => onFocus(s)}
            onFocus={() => onFocus(s)}
            className={`w-9 h-9 rounded-md overflow-hidden border bg-slate-950 shrink-0 ${
              activeId === s.id ? "border-amber-400/70 ring-1 ring-amber-400/35" : "border-amber-500/15"
            }`}
            style={{ boxShadow: activeId === s.id ? `inset 0 0 8px ${color}33` : undefined }}
          >
            <img src={s.iconUrl} alt={s.name} className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}

function KitChip({
  k,
  title,
  sub,
  hint,
  iconUrl,
  color,
}: {
  k: string;
  title: string;
  sub: string;
  hint: string;
  iconUrl?: string;
  color: string;
}) {
  return (
    <div
      className="rounded-md border border-amber-500/15 bg-black/35 px-2.5 py-2"
      title={hint}
      style={{ boxShadow: `inset 0 0 10px ${color}22` }}
    >
      <div className="flex items-center gap-1.5">
        <span className="font-mono text-[10px] font-bold text-amber-200 px-1 rounded bg-amber-500/15">
          {k}
        </span>
        {iconUrl ? <img src={iconUrl} alt="" className="w-4 h-4 object-contain" /> : null}
        <span className="font-display text-xs font-bold text-amber-50 truncate">{title}</span>
      </div>
      <div className="text-[9px] uppercase tracking-wide text-slate-500 mt-0.5">{sub}</div>
    </div>
  );
}
