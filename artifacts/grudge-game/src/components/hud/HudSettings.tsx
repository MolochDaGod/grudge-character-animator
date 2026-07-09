import React, { useEffect, useMemo, useState } from "react";
import { ModalPanel, KitButton, KitTabs } from "@/components/kit";
import {
  useHudStore,
  WIDGET_META,
  THEME_META,
  SCALE_MIN,
  SCALE_MAX,
  type WidgetId,
  type HudTheme,
} from "@/state/hudStore";
import { CAMERA_MODES, type CameraMode } from "@workspace/game-content";
import { useBindingsStore } from "@/state/bindingsStore";
import {
  keybindRows,
  effectiveKey,
  isOverridden,
  keyLabel,
  buildCodeToActions,
  keyboardConflicts,
  isEditableTarget,
  type KeybindRow,
} from "@/lib/hotkeys";

type Tab = "layout" | "colors" | "keybinds";
const TABS: { id: Tab; label: string }[] = [
  { id: "layout", label: "Layout" },
  { id: "colors", label: "Colors" },
  { id: "keybinds", label: "Keybinds" },
];

export function HudSettings({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("layout");

  return (
    <div className="absolute inset-0 z-[80] flex items-center justify-center bg-black/55 backdrop-blur-[1px]">
      <ModalPanel
        title="Interface Options"
        onClose={onClose}
        style={{ width: 560 }}
        bodyClassName="px-1 pb-2"
      >
        <KitTabs tabs={TABS} active={tab} onChange={(t) => setTab(t as Tab)} className="mb-3" />
        <div className="kit-scroll max-h-[60vh] overflow-y-auto px-3">
          {tab === "layout" && <LayoutTab />}
          {tab === "colors" && <ColorsTab />}
          {tab === "keybinds" && <KeybindsTab />}
        </div>
      </ModalPanel>
    </div>
  );
}

/* ── Layout tab ───────────────────────────────────────────────────────────── */

function LayoutTab() {
  const editMode = useHudStore((s) => s.editMode);
  const setEditMode = useHudStore((s) => s.setEditMode);
  const combatMode = useHudStore((s) => s.combatMode);
  const setCombatMode = useHudStore((s) => s.setCombatMode);
  const widgets = useHudStore((s) => s.widgets);
  const setWidgetScale = useHudStore((s) => s.setWidgetScale);
  const setWidgetHidden = useHudStore((s) => s.setWidgetHidden);
  const resetWidget = useHudStore((s) => s.resetWidget);
  const resetLayout = useHudStore((s) => s.resetLayout);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] leading-snug text-amber-100/70">
          Turn on edit mode, then <span className="text-amber-200">drag any panel</span> to move it and{" "}
          <span className="text-amber-200">scroll over it</span> to resize. Changes save automatically.
        </p>
        <KitButton tone={editMode ? "green" : "yellow"} onClick={() => setEditMode(!editMode)}>
          {editMode ? "Editing" : "Edit Layout"}
        </KitButton>
      </div>

      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-sm bg-black/25 px-2.5 py-2 ring-1 ring-amber-900/40">
        <span className="text-[12px] font-semibold text-amber-100">Combat mode (fantasy hotbar)</span>
        <input
          type="checkbox"
          checked={combatMode}
          onChange={(e) => setCombatMode(e.target.checked)}
          className="accent-amber-500"
        />
      </label>

      <div className="space-y-1.5">
        {WIDGET_META.map(({ id, label }) => {
          const cfg = widgets[id];
          const scale = cfg?.scale ?? 1;
          const hidden = cfg?.hidden ?? false;
          return (
            <div
              key={id}
              className="flex items-center gap-2 rounded-sm bg-black/25 px-2.5 py-1.5 ring-1 ring-amber-900/40"
            >
              <label className="flex w-[150px] shrink-0 cursor-pointer items-center gap-2 text-[12px] font-semibold text-amber-100">
                <input
                  type="checkbox"
                  checked={!hidden}
                  onChange={(e) => setWidgetHidden(id as WidgetId, !e.target.checked)}
                  className="accent-amber-500"
                />
                {label}
              </label>
              <input
                type="range"
                min={SCALE_MIN}
                max={SCALE_MAX}
                step={0.05}
                value={scale}
                onChange={(e) => setWidgetScale(id as WidgetId, parseFloat(e.target.value))}
                className="h-1 flex-1 accent-amber-500"
                disabled={hidden}
              />
              <span className="w-10 shrink-0 text-right text-[11px] tabular-nums text-amber-200/80">
                {Math.round(scale * 100)}%
              </span>
              <button
                onClick={() => resetWidget(id as WidgetId)}
                className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-amber-100/45 hover:text-amber-200"
              >
                Reset
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex justify-end pt-1">
        <KitButton tone="red" onClick={resetLayout}>
          Reset All Layout
        </KitButton>
      </div>
    </div>
  );
}

/* ── Colors tab ───────────────────────────────────────────────────────────── */

function ColorsTab() {
  const theme = useHudStore((s) => s.theme);
  const setThemeColor = useHudStore((s) => s.setThemeColor);
  const resetTheme = useHudStore((s) => s.resetTheme);

  return (
    <div className="space-y-3">
      <p className="text-[11px] leading-snug text-amber-100/70">
        Recolor the interface. Health, mana and experience bars, the cast bar and frame accents update live.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {THEME_META.map(({ id, label }) => (
          <label
            key={id}
            className="flex items-center gap-3 rounded-sm bg-black/25 px-2.5 py-2 ring-1 ring-amber-900/40"
          >
            <span
              className="h-8 w-8 shrink-0 rounded-sm ring-1 ring-black/60"
              style={{ background: theme[id as keyof HudTheme] }}
            />
            <span className="flex-1 text-[12px] font-semibold text-amber-100">{label}</span>
            <input
              type="color"
              value={theme[id as keyof HudTheme]}
              onChange={(e) => setThemeColor(id as keyof HudTheme, e.target.value)}
              className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
        ))}
      </div>
      <div className="flex justify-end">
        <KitButton tone="red" onClick={resetTheme}>
          Reset Colors
        </KitButton>
      </div>
    </div>
  );
}

/* ── Keybinds tab ─────────────────────────────────────────────────────────── */

function KeybindsTab() {
  const cameraMode = useHudStore((s) => s.cameraMode);
  const setCameraMode = useHudStore((s) => s.setCameraMode);
  const modeOverrides = useBindingsStore((s) => s.overrides[cameraMode]);
  const setBinding = useBindingsStore((s) => s.setBinding);
  const clearBinding = useBindingsStore((s) => s.clearBinding);
  const resetMode = useBindingsStore((s) => s.resetMode);
  const [capturing, setCapturing] = useState<string | null>(null);

  const rows = useMemo(() => keybindRows(), []);

  // Effective code for an action: override (incl. explicit unbind) else default.
  const codeFor = (id: string): string | null => effectiveKey(modeOverrides, cameraMode, id);

  // Keyboard-only conflict set (codes bound to >1 action in this mode).
  const conflicts = useMemo(
    () => keyboardConflicts(buildCodeToActions(modeOverrides, cameraMode)),
    [modeOverrides, cameraMode],
  );

  // Capture the next keypress when a row is armed. Bindings are stored as the
  // plain KeyboardEvent.code (no modifier prefix), mirroring the Controller.
  useEffect(() => {
    if (!capturing) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === "Escape") {
        setCapturing(null);
        return;
      }
      if (/^(Shift|Control|Alt|Meta)(Left|Right)$/.test(e.code)) return; // bare modifier — keep waiting
      setBinding(cameraMode, capturing, e.code);
      setCapturing(null);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [capturing, cameraMode, setBinding]);

  // Group rows by their group label, preserving order.
  const groups = useMemo(() => {
    const order: string[] = [];
    const byGroup: Record<string, KeybindRow[]> = {};
    for (const r of rows) {
      if (!byGroup[r.group]) {
        byGroup[r.group] = [];
        order.push(r.group);
      }
      byGroup[r.group].push(r);
    }
    return order.map((g) => ({ group: g, rows: byGroup[g] }));
  }, [rows]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-200/70">Mode</span>
          {CAMERA_MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setCameraMode(m.id as CameraMode)}
              title={m.description}
              className={`rounded-sm px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide transition ${
                cameraMode === m.id
                  ? "bg-amber-600/30 text-amber-100 ring-1 ring-amber-500/50"
                  : "text-amber-100/45 hover:text-amber-100/80"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-amber-100/45">Click a key, then press the new bind.</span>
      </div>

      <div className="space-y-3">
        {groups.map(({ group, rows: grows }) => (
          <div key={group}>
            <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-200/60">{group}</div>
            <div className="space-y-1">
              {grows.map((r) => {
                const code = codeFor(r.id);
                const armed = capturing === r.id;
                const dup = code != null && conflicts.has(code);
                const overridden = isOverridden(modeOverrides, r.id);
                return (
                  <div
                    key={r.id}
                    className="flex items-center gap-2 rounded-sm bg-black/25 px-2.5 py-1 ring-1 ring-amber-900/40"
                  >
                    <span className="flex-1 truncate text-[12px] text-amber-100/90">{r.label}</span>
                    {overridden && !armed && (
                      <button
                        onClick={() => clearBinding(cameraMode, r.id)}
                        title="Reset to default"
                        className="text-[9px] font-semibold uppercase tracking-wide text-amber-100/35 hover:text-amber-200"
                      >
                        Default
                      </button>
                    )}
                    <button
                      onClick={() => setCapturing(armed ? null : r.id)}
                      className={`min-w-[78px] rounded-sm px-2 py-1 text-center text-[11px] font-bold tracking-wide transition ${
                        armed
                          ? "bg-amber-500/30 text-amber-100 ring-1 ring-amber-400 animate-pulse"
                          : dup
                            ? "bg-red-900/40 text-red-200 ring-1 ring-red-500/60 hover:brightness-110"
                            : "bg-black/40 text-amber-100/90 ring-1 ring-amber-800/50 hover:ring-amber-500/60"
                      }`}
                    >
                      {armed ? "Press a key…" : keyLabel(code)}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end pt-1">
        <KitButton tone="red" onClick={() => resetMode(cameraMode)}>
          Reset Keybinds
        </KitButton>
      </div>
    </div>
  );
}
