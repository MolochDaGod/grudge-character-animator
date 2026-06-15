import { useCallback, useEffect, useRef, useState } from "react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { FORM_CATALOG, ROLE_LABEL } from "../../types/forms";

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

const SLOTS: (1 | 2 | 3)[] = [1, 2, 3];
const RADIUS = 132; // px from centre to each form slot
const DEADZONE = 38; // px around centre where nothing is selected

/**
 * Worge form radial. Hold **G** to open a ring of the three bound grimoire forms
 * (the Shift+1/2/3 slots) at screen centre; move the mouse toward one and release
 * G — or click — to shapeshift into it. Selecting the form you are already in
 * reverts to the humanoid (same toggle as the Shift hotkeys). Releasing in the
 * dead-zone / Escape / window-blur cancels. This is an additive, friendlier way
 * to pick a form; Shift+1/2/3 still work, and Shift+4/5 stay free for future
 * worge tree abilities.
 */
export function FormRadial() {
  const formSlots = useCharacterStore((s) => s.formSlots);
  const currentFormId = useCharacterStore((s) => s.currentFormId);
  const activateFormSlot = useCharacterStore((s) => s.activateFormSlot);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState<number | null>(null);

  const openRef = useRef(false);
  const activeRef = useRef<number | null>(null);
  openRef.current = open;
  activeRef.current = active;

  const n = SLOTS.length;
  const slotAngle = useCallback((i: number) => -90 + (360 / n) * i, [n]);

  const close = useCallback(
    (commit: boolean) => {
      if (commit && activeRef.current != null) {
        activateFormSlot(SLOTS[activeRef.current]);
      }
      setOpen(false);
      setActive(null);
    },
    [activateFormSlot],
  );

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === "Escape" && openRef.current) {
        e.preventDefault();
        close(false);
        return;
      }
      if (e.code !== "KeyG") return;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(document.activeElement)) return;
      e.preventDefault();
      if (!openRef.current) setOpen(true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== "KeyG" || !openRef.current) return;
      e.preventDefault();
      close(true);
    };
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
  }, [close]);

  const onMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      if (Math.hypot(dx, dy) < DEADZONE) {
        setActive(null);
        return;
      }
      const mouse = (Math.atan2(dy, dx) * 180) / Math.PI;
      let best = 0;
      let bestDelta = Infinity;
      for (let i = 0; i < n; i++) {
        const d = Math.abs(((slotAngle(i) - mouse + 540) % 360) - 180);
        if (d < bestDelta) {
          bestDelta = d;
          best = i;
        }
      }
      setActive(best);
    },
    [n, slotAngle],
  );

  if (!open) return null;

  const activeCfg = active != null ? FORM_CATALOG[formSlots[SLOTS[active]]] : null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 backdrop-blur-[2px]"
      onMouseMove={onMouseMove}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="absolute flex flex-col items-center gap-0.5 pointer-events-none">
        <span className="text-[11px] font-display font-bold uppercase tracking-[0.2em] text-amber-200/90">
          Grimoire
        </span>
        <span className="text-[9px] uppercase tracking-wider text-slate-400">
          {activeCfg
            ? `${activeCfg.label} · ${ROLE_LABEL[activeCfg.role]}`
            : "release to cancel"}
        </span>
      </div>

      {SLOTS.map((slot, i) => {
        const cfg = FORM_CATALOG[formSlots[slot]];
        const rad = (slotAngle(i) * Math.PI) / 180;
        const x = Math.cos(rad) * RADIUS;
        const y = Math.sin(rad) * RADIUS;
        const isActive = i === active;
        const isCurrent = currentFormId === cfg.id;
        return (
          <button
            key={slot}
            type="button"
            onMouseEnter={() => setActive(i)}
            onClick={() => close(true)}
            style={{
              transform: `translate(${x}px, ${y}px)`,
              borderColor: isActive ? cfg.accent : undefined,
            }}
            className={`absolute flex h-[76px] w-[76px] flex-col items-center justify-center gap-1 rounded-full border text-center transition-colors ${
              isActive
                ? "bg-slate-900/95 text-slate-50 shadow-[0_0_18px_2px_rgba(0,0,0,0.5)]"
                : "border-slate-600/60 bg-slate-900/85 text-slate-300 hover:border-amber-400/60"
            }`}
          >
            <img
              src={cfg.emblem}
              alt={cfg.label}
              className="h-7 w-7 object-contain"
              draggable={false}
            />
            <span className="max-w-[64px] truncate text-[9px] font-semibold leading-tight">
              {cfg.label}
            </span>
            <span className="text-[8px] uppercase tracking-wider text-slate-400">
              {isCurrent ? "active" : `Shift+${slot}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
