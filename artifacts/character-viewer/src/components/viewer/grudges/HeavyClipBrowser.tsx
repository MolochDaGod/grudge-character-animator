import { useMemo, useState } from "react";
import { AlertTriangle, Box, Loader2, Play, Skull, Square, Users } from "lucide-react";
import {
  HEAVY_CLIPS,
  HEAVY_PACK_LABELS,
  GAME_CHARACTERS,
  type HeavyPack,
} from "@workspace/character-kit";
import { useHeavyStore } from "../../../hooks/useHeavyStore";

// All eight Heavy packs (the shared grudges clip set every character rides).
const PACK_ORDER: HeavyPack[] = [
  "shooter",
  "pistol",
  "rifle",
  "shotgun",
  "bow",
  "action",
  "knockout",
  "magic",
  "extra",
  "parkour",
];

export function HeavyClipBrowser() {
  const charId = useHeavyStore((s) => s.charId);
  const setCharId = useHeavyStore((s) => s.setCharId);
  const showCollider = useHeavyStore((s) => s.showCollider);
  const setShowCollider = useHeavyStore((s) => s.setShowCollider);
  const previewKey = useHeavyStore((s) => s.previewKey);
  const setPreviewKey = useHeavyStore((s) => s.setPreviewKey);
  const loaded = useHeavyStore((s) => s.loaded);
  const error = useHeavyStore((s) => s.error);
  const [activePack, setActivePack] = useState<HeavyPack>("shooter");

  const clips = useMemo(
    () => HEAVY_CLIPS.filter((c) => c.pack === activePack),
    [activePack],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="text-[11px] text-slate-400 leading-relaxed">
        Grudges-era, Mixamo-rigged characters that all ride one{" "}
        <span className="text-amber-200">mixamorig</span> skeleton and share the
        same {HEAVY_CLIPS.length}-clip Heavy animation set. Pick a character, then
        click a clip to preview it. Additive lab tab; the six-race runtime is
        untouched.
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-amber-200/60">
          <Users className="w-3 h-3" /> Character
        </div>
        <div className="grid grid-cols-3 gap-1 max-h-40 overflow-y-auto pr-1">
          {GAME_CHARACTERS.map((c) => (
            <button
              key={c.id}
              onClick={() => setCharId(c.id)}
              className={`px-2 py-1 rounded text-[10px] font-display font-semibold tracking-wide transition-colors border ${
                charId === c.id
                  ? "bg-amber-500 text-black border-amber-400"
                  : "bg-slate-900/60 text-slate-400 hover:text-amber-200 border-amber-500/15"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {!loaded && !error && (
        <div className="flex items-center gap-2 text-[11px] text-amber-300">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> Summoning the Heavy…
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 text-[11px] text-rose-300 bg-rose-950/30 border border-rose-500/30 rounded p-2">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
          <span className="break-words">{error}</span>
        </div>
      )}

      <button
        onClick={() => setPreviewKey(null)}
        disabled={!loaded}
        className="flex items-center justify-center gap-1.5 w-full py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-display uppercase tracking-wide text-slate-300 transition-colors"
      >
        <Square className="w-3 h-3" /> Idle
      </button>

      <button
        onClick={() => setShowCollider(!showCollider)}
        className={`flex items-center justify-center gap-1.5 w-full py-1.5 rounded-md text-[11px] font-display uppercase tracking-wide transition-colors border ${
          showCollider
            ? "bg-emerald-500/15 border-emerald-400/50 text-emerald-200"
            : "bg-slate-800 border-slate-700 text-slate-400 hover:text-emerald-200"
        }`}
      >
        <Box className="w-3 h-3" /> Collider {showCollider ? "On" : "Off"}
      </button>

      <div className="grid grid-cols-4 gap-1">
        {PACK_ORDER.map((p) => (
          <button
            key={p}
            onClick={() => setActivePack(p)}
            className={`py-1 rounded text-[10px] font-display font-semibold uppercase tracking-wide transition-colors ${
              activePack === p
                ? "bg-amber-500 text-black"
                : "bg-slate-900/60 text-slate-400 hover:text-amber-200 border border-amber-500/15"
            }`}
          >
            {HEAVY_PACK_LABELS[p]}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1">
        {clips.map((c) => {
          const active = previewKey === c.key;
          const isDeath = c.file.startsWith("death") || c.pack === "knockout";
          return (
            <button
              key={c.key}
              onClick={() => setPreviewKey(c.key)}
              disabled={!loaded}
              className={`flex items-center gap-2 w-full px-2.5 py-1.5 rounded-md text-[11px] transition-colors border disabled:opacity-40 disabled:cursor-not-allowed ${
                active
                  ? "bg-amber-500/15 border-amber-400 text-amber-50"
                  : "bg-slate-900/40 border-slate-800 text-slate-300 hover:border-amber-500/40 hover:text-amber-100"
              }`}
            >
              {isDeath ? (
                <Skull className="w-3 h-3 text-rose-300 flex-shrink-0" />
              ) : (
                <Play className="w-3 h-3 text-slate-400 flex-shrink-0" />
              )}
              <span className="flex-1 text-left truncate">{c.label}</span>
              {!c.loop && (
                <span className="text-[9px] text-slate-500 tracking-wide">1×</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
