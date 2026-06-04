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
      <div className="aspect-video bg-slate-900/70 flex items-center justify-center overflow-hidden relative">
        {broken ? (
          <span className="text-4xl">{cls.emoji}</span>
        ) : (
          <img
            src={cls.hero}
            alt={cls.name}
            loading="lazy"
            onError={() => setBroken(true)}
            className={`w-full h-full object-cover transition-transform duration-300 ${active ? "scale-105" : "group-hover:scale-105"}`}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
        <span
          className="absolute top-1.5 left-1.5 text-lg drop-shadow"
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
