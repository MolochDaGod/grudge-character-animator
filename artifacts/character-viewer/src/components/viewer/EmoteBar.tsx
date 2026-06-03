import { useCharacterStore } from "../../hooks/useCharacterStore";
import { EMOTES } from "../../types/emotes";

/**
 * Floating emote bar (bottom-center overlay). Mirrors the numpad / number-row
 * 1-9 hotkeys and lets the clips be triggered by click too.
 */
export function EmoteBar() {
  const setCurrentAnim = useCharacterStore((s) => s.setCurrentAnim);
  const currentAnim = useCharacterStore((s) => s.currentAnim);

  if (EMOTES.length === 0) return null;

  return (
    <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-end gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur border border-slate-700/60 shadow-lg z-10">
      {EMOTES.map((e) => {
        const active = currentAnim.file === e.clip.file;
        return (
          <button
            key={e.num}
            onClick={() => setCurrentAnim(e.clip)}
            title={`${e.label} — press ${e.num}`}
            className={`flex flex-col items-center justify-center w-12 h-12 rounded-lg border text-[10px] font-semibold transition-colors ${
              active
                ? "bg-amber-500 text-black border-amber-400"
                : "bg-slate-800/70 text-slate-300 border-slate-700/50 hover:border-amber-400/60 hover:text-amber-200"
            }`}
          >
            <span className="text-sm font-bold leading-none">{e.num}</span>
            <span className="mt-0.5 leading-none truncate max-w-[44px]">{e.label}</span>
          </button>
        );
      })}
    </div>
  );
}
