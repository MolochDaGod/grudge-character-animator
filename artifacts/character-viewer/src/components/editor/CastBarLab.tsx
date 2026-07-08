import { useEffect, useRef } from "react";
import { Sparkles } from "lucide-react";
import { useEditorStore } from "../../hooks/useEditorStore";
import { useCharacterStore } from "../../hooks/useCharacterStore";

/**
 * Bottom-center MMO-style cast bar. Tracks hover-cast progress from the editor
 * store (fed by useSkillHotkeys) and mirrors world `skillCast.extend` windup.
 */
export function CastBarLab() {
  const castProgress = useEditorStore((s) => s.castProgress);
  const setCastProgress = useEditorStore((s) => s.setCastProgress);
  const endCast = useEditorStore((s) => s.endCast);
  const castTimeScale = useCharacterStore((s) => s.castTimeScale);
  const animProgress = useCharacterStore((s) => s.animProgress);
  const startRef = useRef(0);
  const rafRef = useRef(0);

  useEffect(() => {
    if (!castProgress.active) return;
    startRef.current = performance.now();

    const tick = () => {
      const elapsed = (performance.now() - startRef.current) / 1000;
      const dur = Math.max(0.05, castProgress.durationSec);
      const p = Math.min(1, elapsed / dur);
      setCastProgress(p);
      if (p >= 1) {
        endCast();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [castProgress.active, castProgress.durationSec, castProgress.skillName, setCastProgress, endCast]);

  if (!castProgress.active && castTimeScale === 1) return null;

  const pct = castProgress.active
    ? castProgress.progress * 100
    : animProgress;
  const label = castProgress.skillName ?? "Casting";
  const extend = castProgress.extend;
  const remain = castProgress.active
    ? Math.max(0, castProgress.durationSec * (1 - castProgress.progress))
    : 0;

  return (
    <div className="pointer-events-none absolute bottom-16 left-1/2 -translate-x-1/2 z-30 w-72 max-w-[90vw]">
      <div className="rounded-lg border border-amber-500/30 bg-slate-950/85 backdrop-blur-md px-3 py-2 shadow-xl">
        <div className="flex items-center gap-2 mb-1.5">
          <Sparkles className="w-3.5 h-3.5 text-amber-300 flex-shrink-0" />
          <span className="font-display text-[11px] font-bold text-amber-100 truncate flex-1">
            {label}
          </span>
          {extend > 1 && (
            <span className="text-[9px] font-mono text-violet-300/90 tabular-nums">
              ×{extend.toFixed(1)}
            </span>
          )}
          {castProgress.active && (
            <span className="text-[9px] font-mono text-slate-400 tabular-nums">
              {remain.toFixed(1)}s
            </span>
          )}
        </div>
        <div className="h-2 rounded-full bg-slate-800 overflow-hidden ring-1 ring-amber-500/20">
          <div
            className="h-full rounded-full transition-[width] duration-75 ease-linear"
            style={{
              width: `${pct}%`,
              background: castProgress.channeling
                ? "linear-gradient(90deg, #7c3aed, #f59e0b)"
                : "linear-gradient(90deg, #f59e0b, #fbbf24)",
              boxShadow: "0 0 12px rgba(251,191,36,0.45)",
            }}
          />
        </div>
        <div className="mt-1 text-[8px] uppercase tracking-[0.2em] text-slate-500 text-center">
          {castProgress.channeling ? "Channeling" : "Wind-up"}
        </div>
      </div>
    </div>
  );
}