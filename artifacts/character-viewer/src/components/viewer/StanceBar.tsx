import { Sword, Backpack, Pickaxe, Hammer, type LucideIcon } from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { StanceMode } from "../../hooks/useCharacterStore";

const STANCES: { id: StanceMode; label: string; Icon: LucideIcon; hint: string }[] = [
  { id: "combat", label: "Combat", Icon: Sword, hint: "Weapon drawn, combat anims" },
  { id: "harvest", label: "Harvest", Icon: Pickaxe, hint: "Gathering tools in hand" },
  { id: "build", label: "Build", Icon: Hammer, hint: "Construction stance" },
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
  const sheathed = useCharacterStore((s) => s.sheathed);
  const toggleSheathed = useCharacterStore((s) => s.toggleSheathed);

  // In a non-combat stance the weapon is force-stowed, so the manual toggle only
  // makes sense in Combat (where the hand is otherwise holding the weapon).
  const stowedByStance = stanceMode !== "combat";

  return (
    <div className="absolute top-3 left-3 flex flex-col gap-1 px-2 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur border border-slate-700/60 shadow-lg z-10">
      <span className="text-[9px] uppercase tracking-wider text-slate-500 px-0.5">
        Stance · <span className="text-amber-400/80">Q</span> cycle
      </span>
      <div className="flex gap-1">
        {STANCES.map((st) => {
          const active = stanceMode === st.id;
          return (
            <button
              key={st.id}
              onClick={() => setStanceMode(st.id)}
              title={st.hint}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-md text-[10px] font-semibold border transition-colors ${
                active
                  ? "bg-amber-500 text-black border-amber-400 shadow-[0_0_10px_-2px] shadow-amber-500/60"
                  : "bg-slate-800/70 text-slate-300 border-slate-700/50 hover:border-amber-400/60 hover:text-amber-100"
              }`}
            >
              <st.Icon size={14} />
              {st.label}
            </button>
          );
        })}
      </div>

      {/* Explicit put-away / draw — stows the weapon on the quiver socket */}
      {activeStandaloneWeapon && (
        <button
          onClick={toggleSheathed}
          disabled={stowedByStance}
          className={`mt-0.5 px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors ${
            stowedByStance
              ? "bg-slate-800/50 text-slate-500 border-slate-700/40 cursor-not-allowed"
              : sheathed
                ? "bg-emerald-600 text-white border-emerald-400 hover:bg-emerald-500"
                : "bg-slate-800/70 text-slate-300 border-slate-700/50 hover:border-emerald-400/60"
          }`}
          title={
            stowedByStance
              ? "Weapon is already stowed in this stance"
              : sheathed
                ? "Draw the weapon back into hand"
                : "Stow the weapon on the quiver/back"
          }
        >
          {stowedByStance ? (
            "Stowed (stance)"
          ) : sheathed ? (
            <span className="flex items-center justify-center gap-1"><Sword size={12} /> Draw weapon</span>
          ) : (
            <span className="flex items-center justify-center gap-1"><Backpack size={12} /> Put weapon away</span>
          )}
        </button>
      )}

      {stanceMode !== "combat" && !activeStandaloneWeapon && (
        <span className="text-[9px] text-slate-500 px-0.5 max-w-[150px] leading-snug">
          Equip a weapon (Wpns tab) to see it stow on the back.
        </span>
      )}
    </div>
  );
}
