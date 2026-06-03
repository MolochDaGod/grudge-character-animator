import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { StanceMode } from "../../hooks/useCharacterStore";

const STANCES: { id: StanceMode; label: string }[] = [
  { id: "combat", label: "Combat" },
  { id: "harvest", label: "Harvest" },
  { id: "build", label: "Build" },
];

/**
 * Stance switcher (top-left overlay). Leaving Combat stows the equipped weapon
 * across the back and plays the put-back transition; returning to Combat draws
 * it back into the hand.
 */
export function StanceBar() {
  const stanceMode = useCharacterStore((s) => s.stanceMode);
  const setStanceMode = useCharacterStore((s) => s.setStanceMode);
  const activeStandaloneWeapon = useCharacterStore((s) => s.activeStandaloneWeapon);

  return (
    <div className="absolute top-3 left-3 flex flex-col gap-1 px-2 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur border border-slate-700/60 shadow-lg z-10">
      <span className="text-[9px] uppercase tracking-wider text-slate-500 px-0.5">Stance</span>
      <div className="flex gap-1">
        {STANCES.map((st) => (
          <button
            key={st.id}
            onClick={() => setStanceMode(st.id)}
            className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors ${
              stanceMode === st.id
                ? "bg-amber-500 text-black border-amber-400"
                : "bg-slate-800/70 text-slate-300 border-slate-700/50 hover:border-amber-400/60"
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>
      {stanceMode !== "combat" && !activeStandaloneWeapon && (
        <span className="text-[9px] text-slate-500 px-0.5 max-w-[150px] leading-snug">
          Equip a weapon (Wpns tab) to see it stow on the back.
        </span>
      )}
    </div>
  );
}
