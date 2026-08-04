import { useState } from "react";
import { Hand } from "lucide-react";
import { GRUDGE_CLASSES, type ClassId } from "../../types/grudgeClasses";
import { HARVEST_LOADOUT } from "../../types/harvestTools";
import { CLASS_ICON, harvestToolIcon } from "./selectorIcons";

interface Props {
  selected: ClassId | null;
  onSelect: (id: ClassId) => void;
  harvestSelected: boolean;
  onSelectHarvest: () => void;
  /** Dense layout for forge sidebar (Undead create UI) */
  compact?: boolean;
}

export function ClassPicker({
  selected,
  onSelect,
  harvestSelected,
  onSelectHarvest,
  compact = false,
}: Props) {
  if (compact) {
    return (
      <div className="grid grid-cols-2 gap-2">
        {GRUDGE_CLASSES.map((c) => {
          const active = !harvestSelected && selected === c.id;
          const Icon = CLASS_ICON[c.id];
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelect(c.id)}
              title={c.desc}
              className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border text-left text-[11px] transition ${
                active
                  ? "border-amber-400/60 bg-amber-500/15 text-amber-50"
                  : "border-slate-600/40 text-slate-400 hover:border-amber-500/30"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" style={{ color: c.color }} strokeWidth={1.5} />
              <span className="font-display truncate">{c.name}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {GRUDGE_CLASSES.map((c) => (
          <ClassCard
            key={c.id}
            cls={c}
            active={!harvestSelected && selected === c.id}
            onSelect={onSelect}
          />
        ))}
      </div>
      <HarvestCard active={harvestSelected} onSelect={onSelectHarvest} />
    </div>
  );
}

function ClassCard({
  cls,
  active,
  onSelect,
}: {
  cls: (typeof GRUDGE_CLASSES)[number];
  active: boolean;
  onSelect: (id: ClassId) => void;
}) {
  const [broken, setBroken] = useState(false);
  const Icon = CLASS_ICON[cls.id];
  return (
    <button
      onClick={() => onSelect(cls.id)}
      className={`group relative rounded-lg overflow-hidden border text-left transition-all ${
        active ? "shadow-[0_0_18px_rgba(251,191,36,0.3)]" : "border-amber-500/15 hover:border-amber-400/50"
      }`}
      style={active ? { borderColor: cls.color, boxShadow: `0 0 18px ${cls.color}55` } : {}}
    >
      <div
        className="rpg-frame aspect-square flex items-center justify-center overflow-hidden relative"
        style={{ background: `radial-gradient(ellipse at 50% 38%, ${cls.color}30, #0a0f1c 72%)` }}
      >
        {broken ? (
          <Icon
            className="w-1/2 h-1/2"
            strokeWidth={1.5}
            style={{ color: cls.color, filter: `drop-shadow(0 0 8px ${cls.color}aa)` }}
          />
        ) : (
          <img
            src={cls.hero}
            alt={cls.name}
            loading="lazy"
            onError={() => setBroken(true)}
            className={`w-[94%] h-[94%] object-contain drop-shadow-[0_3px_12px_rgba(0,0,0,0.65)] transition-transform duration-300 ${active ? "scale-105" : "group-hover:scale-105"}`}
          />
        )}
      </div>
      <div className={`px-2.5 py-2 ${active ? "bg-amber-500/10" : "bg-slate-950/70"}`}>
        <div className="font-display text-sm font-bold" style={{ color: active ? cls.color : undefined }}>
          {cls.name}
        </div>
        <div className="text-[9px] uppercase tracking-wider text-amber-200/50 mb-1">{cls.role}</div>
        <div className="text-[10px] text-slate-400 leading-tight">{cls.desc}</div>
      </div>
    </button>
  );
}

function HarvestCard({ active, onSelect }: { active: boolean; onSelect: () => void }) {
  const color = "#84cc16";
  return (
    <button
      onClick={onSelect}
      className={`group relative rounded-lg overflow-hidden border text-left transition-all ${
        active ? "shadow-[0_0_18px_rgba(132,204,22,0.3)]" : "border-amber-500/15 hover:border-amber-400/50"
      }`}
      style={active ? { borderColor: color, boxShadow: `0 0 18px ${color}55` } : {}}
    >
      <div
        className="rpg-frame flex items-center gap-4 p-4"
        style={{ background: `radial-gradient(ellipse at 12% 50%, ${color}26, #0a0f1c 74%)` }}
      >
        <div
          className="flex-shrink-0 w-16 h-16 rounded-lg bg-slate-950/70 flex items-center justify-center ring-1"
          style={{ borderColor: color, boxShadow: `inset 0 0 12px ${color}40` }}
        >
          <Hand className="w-9 h-9" strokeWidth={1.5} style={{ color }} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-display text-sm font-bold" style={{ color: active ? color : "#fde68a" }}>
              Unarmed / Harvest
            </span>
            <span className="text-[9px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-900/70 border border-slate-700 text-slate-400">
              Gathering set
            </span>
          </div>
          <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
            Non-combat gathering loadout — no skill tree. Equips the unarmed preset and the harvest toolset.
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {HARVEST_LOADOUT.map((t) => {
              const Icon = harvestToolIcon(t.id);
              return (
                <span
                  key={t.id}
                  title={t.description}
                  className="flex items-center gap-1 text-[9px] px-1.5 py-1 rounded bg-slate-900/70 border border-slate-700 text-slate-300"
                >
                  <Icon className="w-3.5 h-3.5" style={{ color }} /> {t.label}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </button>
  );
}
