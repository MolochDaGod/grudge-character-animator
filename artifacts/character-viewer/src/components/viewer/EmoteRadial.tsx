import { useCallback, useEffect, useRef, useState } from "react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { EMOTES, type ResolvedEmote } from "../../types/emotes";

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

const RADIUS = 132; // px from centre to each emote slot
const DEADZONE = 38; // px around centre where nothing is selected

/**
 * Emote radial menu. Hold **Y** to open a ring of emotes at screen centre; move
 * the mouse toward a slot to highlight it and release Y (or click a slot) to
 * play that emote. Releasing in the dead-zone cancels. This replaces the old
 * always-on bottom bar + hardcoded 1-9 number-key emotes, freeing those keys
 * for the worge form abilities.
 */
export function EmoteRadial() {
  const setCurrentAnim = useCharacterStore((s) => s.setCurrentAnim);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<number | null>(null);

  // Mirror live state into refs so the global key handlers read the latest value
  // without re-subscribing the listeners on every change.
  const openRef = useRef(false);
  const activeRef = useRef<number | null>(null);
  openRef.current = open;
  activeRef.current = active;

  const n = EMOTES.length;

  // Angle (deg, screen space: 0 = right, +y = down) of slot i, first at top.
  const slotAngle = useCallback((i: number) => -90 + (360 / n) * i, [n]);

  const fire = useCallback(
    (emote: ResolvedEmote | undefined) => {
      if (emote) setCurrentAnim(emote.clip);
    },
    [setCurrentAnim],
  );

  const close = useCallback(
    (commit: boolean) => {
      if (commit && activeRef.current != null) fire(EMOTES[activeRef.current]);
      setOpen(false);
      setActive(null);
    },
    [fire],
  );

  // Hold-Y to open, release to commit. Escape cancels.
  useEffect(() => {
    if (n === 0) return;
    const onDown = (e: KeyboardEvent) => {
      if (e.code === "Escape" && openRef.current) {
        e.preventDefault();
        close(false);
        return;
      }
      if (e.code !== "KeyY") return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(document.activeElement)) return;
      // While transformed into a worge form the radial would obscure the form
      // ability bar — emotes are a humanoid-only flourish, so yield.
      if (useCharacterStore.getState().currentFormId) return;
      e.preventDefault();
      if (!openRef.current) setOpen(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== "KeyY" || !openRef.current) return;
      e.preventDefault();
      close(true);
    };
    // If the window loses focus mid-hold, the keyup may never arrive — cancel.
    const onBlur = () => {
      if (openRef.current) close(false);
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [close, n]);

  const onMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < DEADZONE) {
        setActive(null);
        return;
      }
      const mouse = (Math.atan2(dy, dx) * 180) / Math.PI;
      let best = 0;
      let bestDelta = Infinity;
      for (let i = 0; i < n; i++) {
        let d = Math.abs(((slotAngle(i) - mouse + 540) % 360) - 180);
        if (d < bestDelta) {
          bestDelta = d;
          best = i;
        }
      }
      setActive(best);
    },
    [n, slotAngle],
  );

  if (!open || n === 0) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 backdrop-blur-[2px]"
      onMouseMove={onMouseMove}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Centre hub */}
      <div className="absolute flex flex-col items-center gap-0.5 pointer-events-none">
        <span className="text-[11px] font-display font-bold uppercase tracking-[0.2em] text-amber-200/90">
          Emotes
        </span>
        <span className="text-[9px] uppercase tracking-wider text-slate-400">
          {active != null ? EMOTES[active].label : "release to cancel"}
        </span>
      </div>

      {EMOTES.map((emote, i) => {
        const rad = (slotAngle(i) * Math.PI) / 180;
        const x = Math.cos(rad) * RADIUS;
        const y = Math.sin(rad) * RADIUS;
        const isActive = i === active;
        return (
          <button
            key={emote.num}
            type="button"
            onMouseEnter={() => setActive(i)}
            onClick={() => close(true)}
            style={{ transform: `translate(${x}px, ${y}px)` }}
            className={`absolute flex h-16 w-16 flex-col items-center justify-center rounded-full border text-center transition-colors ${
              isActive
                ? "border-amber-400 bg-amber-500 text-black shadow-[0_0_18px_2px_rgba(251,191,36,0.55)]"
                : "border-slate-600/60 bg-slate-900/85 text-slate-300 hover:border-amber-400/60"
            }`}
          >
            <span className="text-[10px] font-bold leading-none">
              {emote.num}
            </span>
            <span className="mt-0.5 max-w-[56px] truncate text-[9px] font-semibold leading-tight">
              {emote.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
