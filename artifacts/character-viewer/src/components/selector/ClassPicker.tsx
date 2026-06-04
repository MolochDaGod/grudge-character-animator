import { useState } from "react";
import { GRUDGE_CLASSES, type ClassId } from "../../types/grudgeClasses";

interface Props {
  selected: ClassId | null;
  onSelect: (id: ClassId) => void;
}

export function ClassPicker({ selected, onSelect }: Props) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
      {GRUDGE_CLASSES.map((c) => (
        <ClassCard key={c.id} cls={c} active={selected === c.id} onSelect={onSelect} />
      ))}
    </div>
  );
}

function ClassCard({
  cls, active, onSelect,
}: {
  cls: (typeof GRUDGE_CLASSES)[number];
  active: boolean;
  onSelect: (id: ClassId) => void;
}) {
  const [broken, setBroken] = useState(false);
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
          <span className="text-5xl">{cls.emoji}</span>
        ) : (
          <img
            src={cls.hero}
            alt={cls.name}
            loading="lazy"
            onError={() => setBroken(true)}
            className={`w-[94%] h-[94%] object-contain drop-shadow-[0_3px_12px_rgba(0,0,0,0.65)] transition-transform duration-300 ${active ? "scale-105" : "group-hover:scale-105"}`}
          />
        )}
        <span
          className="absolute top-1 left-1.5 text-lg drop-shadow"
          style={{ filter: `drop-shadow(0 0 6px ${cls.color})` }}
        >
          {cls.emoji}
        </span>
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
