import { useState } from "react";
import { X, PawPrint, Sparkles, Palette, Ruler, RotateCcw } from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { DEFAULT_FORM_FIT } from "../../hooks/useCharacterStore";
import {
  FORM_CATALOG,
  ROLE_LABEL,
  type FormId,
} from "../../types/forms";
import { CLASS_BOOK, bookIdFromClass } from "../../types/classBooks";
import { useGrudgeStore } from "../../hooks/useGrudgeStore";
import { parseViewerQuery } from "../../lib/viewerQuery";
import { FORM_RACE_STYLES } from "../../utils/formRaceStyles";
import { RACES } from "../../types/races";

const SLOTS: (1 | 2 | 3)[] = [1, 2, 3];
const BAND_OPTIONS = [2, 3, 4, 5];

/** Compact labelled slider used by the cartoon/fit tuning controls. */
function Dial({
  label,
  value,
  min,
  max,
  step,
  onChange,
  fmt,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  fmt?: (v: number) => string;
}) {
  return (
    <label className="flex items-center gap-2 text-[11px] text-slate-300">
      <span className="w-20 shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="h-1 flex-1 cursor-pointer accent-amber-500"
      />
      <span className="w-10 shrink-0 text-right font-mono text-amber-300">
        {fmt ? fmt(value) : value.toFixed(2)}
      </span>
    </label>
  );
}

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
  const formToon = useCharacterStore((s) => s.formToon);
  const setFormToon = useCharacterStore((s) => s.setFormToon);
  const activeFit = useCharacterStore((s) =>
    currentFormId ? s.formFit[currentFormId] : undefined,
  );
  const setFormFit = useCharacterStore((s) => s.setFormFit);
  const resetFormFit = useCharacterStore((s) => s.resetFormFit);
  const fit = activeFit ?? DEFAULT_FORM_FIT;

  const [dragId, setDragId] = useState<FormId | null>(null);
  const [overSlot, setOverSlot] = useState<1 | 2 | 3 | null>(null);
  const classId = useGrudgeStore((s) => s.classId);
  const book = CLASS_BOOK[bookIdFromClass(classId, parseViewerQuery().rawClass)];
  const tray = book.forms.filter((id) => FORM_CATALOG[id]);
  const selectedRace = useCharacterStore((s) => s.selectedRace);
  const setSelectedRace = useCharacterStore((s) => s.setSelectedRace);
  const showFormLook = book.title === "Worge Grimoire" || book.title === "Verduror Grimoire";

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
            {book.title}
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
          {tray.map((id) => {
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

        {showFormLook && (
        <>
        <div className="mt-6 rounded-lg border border-slate-700 bg-slate-800/40 p-3">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            Race look · {currentFormId === "iguana" ? "iguana scales" : "bear fur"}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FORM_RACE_STYLES.map((st) => {
              const race = RACES.find((r) => r.id === st.raceId);
              if (!race) return null;
              const on = selectedRace.id === st.raceId;
              const swatch = currentFormId === "iguana" ? st.iguana : st.bear;
              return (
                <button
                  key={st.raceId}
                  type="button"
                  onClick={() => setSelectedRace(race)}
                  className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] font-semibold ${
                    on
                      ? "border-amber-400 text-amber-100"
                      : "border-slate-600 text-slate-400 hover:border-amber-600/60"
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: swatch }}
                  />
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="mt-3 rounded-lg border border-slate-700 bg-slate-800/40 p-3">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Palette size={14} className="text-amber-500" />
              Cartoon Shading
            </div>
            <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
              <input
                type="checkbox"
                checked={formToon.enabled}
                onChange={(e) => setFormToon({ enabled: e.target.checked })}
                className="h-3.5 w-3.5 cursor-pointer accent-amber-500"
              />
              Enabled
            </label>
          </div>

          {formToon.enabled && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 text-[11px] text-slate-300">
                <span className="w-20 shrink-0">Cel bands</span>
                <div className="flex flex-1 gap-1">
                  {BAND_OPTIONS.map((b) => (
                    <button
                      key={b}
                      onClick={() => setFormToon({ bands: b })}
                      className={[
                        "flex-1 rounded border px-1 py-0.5 font-mono text-[11px] transition",
                        formToon.bands === b
                          ? "border-amber-400 bg-amber-500/15 text-amber-200"
                          : "border-slate-600 bg-slate-800 text-slate-400 hover:border-amber-600/60",
                      ].join(" ")}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
              <Dial
                label="Brightness"
                value={formToon.brightness}
                min={0.5}
                max={1.6}
                step={0.05}
                onChange={(v) => setFormToon({ brightness: v })}
              />
              <Dial
                label="Saturation"
                value={formToon.saturation}
                min={0}
                max={2.5}
                step={0.05}
                onChange={(v) => setFormToon({ saturation: v })}
              />
            </div>
          )}
        </div>

        {/* ── Per-form fit (size + ground) — the form's "math", live ────────── */}
        {currentFormId && (
          <div className="mt-3 rounded-lg border border-slate-700 bg-slate-800/40 p-3">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Ruler size={14} className="text-amber-500" />
                {FORM_CATALOG[currentFormId].label} Fit
              </div>
              <button
                onClick={() => resetFormFit(currentFormId)}
                className="flex items-center gap-1 rounded border border-slate-600 bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-700"
              >
                <RotateCcw size={11} />
                Reset
              </button>
            </div>
            <div className="flex flex-col gap-2">
              <Dial
                label="Size"
                value={fit.scale}
                min={0.5}
                max={2}
                step={0.02}
                onChange={(v) => setFormFit(currentFormId, { scale: v })}
                fmt={(v) => `${v.toFixed(2)}x`}
              />
              <Dial
                label="Ground Y"
                value={fit.offsetY}
                min={-1}
                max={1}
                step={0.02}
                onChange={(v) => setFormFit(currentFormId, { offsetY: v })}
              />
            </div>
          </div>
        )}
        </>
        )}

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
