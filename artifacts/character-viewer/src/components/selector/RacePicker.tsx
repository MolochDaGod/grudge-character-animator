import { useState } from "react";
import { GRUDGE_RACES, type GrudgeRaceId } from "../../types/grudgeClasses";

interface Props {
  selected: GrudgeRaceId | null;
  onSelect: (id: GrudgeRaceId) => void;
}

export function RacePicker({ selected, onSelect }: Props) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
      {GRUDGE_RACES.map((race) => (
        <RaceCard
          key={race.id}
          id={race.id}
          name={race.name}
          img={race.img}
          blurb={race.blurb}
          active={selected === race.id}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function RaceCard({
  id, name, img, blurb, active, onSelect,
}: {
  id: GrudgeRaceId; name: string; img: string; blurb: string;
  active: boolean; onSelect: (id: GrudgeRaceId) => void;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <button
      onClick={() => onSelect(id)}
      title={blurb}
      className={`group relative rounded-lg overflow-hidden border text-left transition-all ${
        active
          ? "border-amber-400 shadow-[0_0_18px_rgba(251,191,36,0.35)]"
          : "border-amber-500/15 hover:border-amber-400/50"
      }`}
    >
      <div className="aspect-[3/4] bg-slate-900/70 flex items-center justify-center overflow-hidden">
        {broken ? (
          <span className="text-3xl font-display text-amber-300/40">{name[0]}</span>
        ) : (
          <img
            src={img}
            alt={name}
            loading="lazy"
            onError={() => setBroken(true)}
            className={`w-full h-full object-cover transition-transform duration-300 ${active ? "scale-105" : "group-hover:scale-105"}`}
          />
        )}
      </div>
      <div className={`px-2 py-1.5 ${active ? "bg-amber-500/15" : "bg-slate-950/70"}`}>
        <div className={`font-display text-xs font-bold ${active ? "text-ember-glow" : "text-amber-100/80"}`}>{name}</div>
        <div className="text-[9px] text-slate-400 leading-tight truncate">{blurb}</div>
      </div>
    </button>
  );
}
