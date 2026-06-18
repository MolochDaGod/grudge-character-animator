import { useState } from "react";
import { X, PawPrint, Sparkles } from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import {
  FORM_CATALOG,
  ROLE_LABEL,
  type FormId,
} from "../../types/forms";

const SLOTS: (1 | 2 | 3)[] = [1, 2, 3];

/**
 * The Worge Grimoire: a drag-and-drop binder of unlocked animal forms. Drag a
 * form from the tray onto a Shift-slot to bind it; click a slot to transform
 * into it (or revert if it's already active). Opened from the floating class
 * emblem above the character. Rendered as a DOM overlay above the canvas.
 */
export function GrimoirePanel() {
  const open = useCharacterStore((s) => s.grimoireOpen);
  const setOpen = useCharacterStore((s) => s.setGrimoireOpen);
  const formSlots = useCharacterStore((s) => s.formSlots);
  const unlockedForms = useCharacterStore((s) => s.unlockedForms);
  const currentFormId = useCharacterStore((s) => s.currentFormId);
  const assignFormSlot = useCharacterStore((s) => s.assignFormSlot);
  const activateFormSlot = useCharacterStore((s) => s.activateFormSlot);
  const setForm = useCharacterStore((s) => s.setForm);

  const [dragId, setDragId] = useState<FormId | null>(null);
  const [overSlot, setOverSlot] = useState<1 | 2 | 3 | null>(null);

  if (!open) return null;

  const handleDrop = (slot: 1 | 2 | 3) => {
    if (dragId) assignFormSlot(slot, dragId);
    setDragId(null);
    setOverSlot(null);
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-[min(94vw,720px)] max-h-[88vh] overflow-y-auto rounded-xl border border-amber-700/40 bg-gradient-to-b from-slate-900 to-slate-950 p-6 shadow-2xl">
        <button
          onClick={() => setOpen(false)}
          className="absolute right-3 top-3 rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          aria-label="Close grimoire"
        >
          <X size={18} />
        </button>

        <div className="mb-1 flex items-center gap-2">
          <PawPrint size={20} className="text-amber-500" />
          <h2 className="text-lg font-bold tracking-wide text-amber-200">
            Worge Grimoire
          </h2>
        </div>
        <p className="mb-5 text-xs text-slate-400">
          Drag a form onto a slot to bind it. Click a slot to shift; press
          <span className="mx-1 rounded bg-slate-800 px-1 font-mono text-slate-300">
            Shift+1/2/3
          </span>
          in the scene. Keys <span className="font-mono text-slate-300">1-5</span> fire
          the active form's abilities.
        </p>

        {/* ── Bound slots ──────────────────────────────────────────────── */}
        <div className="mb-6 grid grid-cols-3 gap-3">
          {SLOTS.map((slot) => {
            const id = formSlots[slot];
            const cfg = FORM_CATALOG[id];
            const isActive = currentFormId === id;
            const isOver = overSlot === slot;
            return (
              <button
                key={slot}
                onClick={() => activateFormSlot(slot)}
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverSlot(slot);
                }}
                onDragLeave={() => setOverSlot((s) => (s === slot ? null : s))}
                onDrop={() => handleDrop(slot)}
                className={[
                  "group relative flex flex-col items-center gap-2 rounded-lg border-2 p-3 transition",
                  isActive
                    ? "border-amber-400 bg-amber-500/10"
                    : "border-slate-700 bg-slate-800/50 hover:border-amber-600/60",
                  isOver ? "ring-2 ring-amber-400" : "",
                ].join(" ")}
                style={{ boxShadow: isActive ? `0 0 18px ${cfg.accent}55` : undefined }}
              >
                <span className="absolute left-2 top-2 rounded bg-slate-900/80 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                  Shift+{slot}
                </span>
                <img
                  src={cfg.emblem}
                  alt={cfg.label}
                  className="h-16 w-16 rounded-full object-cover"
                  style={{ outline: `2px solid ${cfg.accent}` }}
                  draggable={false}
                />
                <span className="text-sm font-semibold text-slate-100">{cfg.label}</span>
                <span
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{ background: `${cfg.accent}33`, color: cfg.accent }}
                >
                  {ROLE_LABEL[cfg.role]}
                </span>
                {isActive && (
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400">
                    Active
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* ── Unlocked forms tray ──────────────────────────────────────── */}
        <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Unlocked Forms
        </div>
        <div className="flex flex-wrap gap-3">
          {unlockedForms.map((id) => {
            const cfg = FORM_CATALOG[id];
            return (
              <div
                key={id}
                draggable
                onDragStart={() => setDragId(id)}
                onDragEnd={() => {
                  setDragId(null);
                  setOverSlot(null);
                }}
                title={cfg.blurb}
                className={
                  "relative flex w-28 cursor-grab flex-col items-center gap-1.5 rounded-lg border bg-slate-800/60 p-2.5 transition hover:border-amber-600/60 active:cursor-grabbing " +
                  (cfg.legendary ? "border-amber-500/60" : "border-slate-700")
                }
              >
                {cfg.legendary && (
                  <span
                    className="absolute right-1.5 top-1.5 flex items-center gap-0.5 rounded-full px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider"
                    style={{ background: "rgba(212,175,55,0.22)", color: "#d4af37" }}
                    title="Legendary form"
                  >
                    <Sparkles className="h-2.5 w-2.5" />
                    Legendary
                  </span>
                )}
                <img
                  src={cfg.emblem}
                  alt={cfg.label}
                  className="h-12 w-12 rounded-full object-cover"
                  style={{ outline: `2px solid ${cfg.accent}` }}
                  draggable={false}
                />
                <span className="text-xs font-medium text-slate-200">{cfg.label}</span>
                <span
                  className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider"
                  style={{ background: `${cfg.accent}33`, color: cfg.accent }}
                >
                  {ROLE_LABEL[cfg.role]}
                </span>
                <span className="text-center text-[10px] leading-tight text-slate-500">
                  {cfg.blurb}
                </span>
              </div>
            );
          })}
        </div>

        {currentFormId && (
          <div className="mt-5 flex justify-end">
            <button
              onClick={() => setForm(null)}
              className="rounded-md border border-slate-600 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-200 hover:bg-slate-700"
            >
              Revert to Humanoid
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
