import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  type CameraMode,
  type PlayHudMode,
  cyclePlayHudMode as advancePlayHudMode,
} from "@workspace/game-content";
import type { CombatHotbarTheme } from "@/components/actionbar/combatHotbarLayout";
import { combatHotbarTheme } from "@/components/actionbar/combatHotbarLayout";

/* ============================================================================
 * HUD customization store (/game/hud).
 *
 * Holds everything the WoW-style interface options can change:
 *  - editMode: drag/scale layout toggle (transient — never persisted)
 *  - cameraMode: which binding set the keybind tab edits/uses
 *  - widgets: per-widget layout overrides (offset, scale, hidden)
 *  - theme: recolorable HUD accent colors (applied as CSS vars)
 *
 * Action-bar keybinds are NOT stored here — they live in the ONE shared
 * `bindingsStore` (over game-content defaults), edited by both the Controller
 * and the HUD keybind tab. Persisted under `grudge:hud-config`. Domain/progress
 * state lives in the separate panelStore — this store is purely interface
 * customization.
 * ========================================================================== */

export type WidgetId =
  | "unitframes"
  | "target"
  | "roster-frames"
  | "castbar"
  | "minimap"
  | "quests"
  | "chat"
  | "actionbar";

export interface WidgetCfg {
  dx: number;
  dy: number;
  scale: number;
  hidden: boolean;
}

export const DEFAULT_WIDGET: WidgetCfg = { dx: 0, dy: 0, scale: 1, hidden: false };

export const WIDGET_META: { id: WidgetId; label: string }[] = [
  { id: "unitframes", label: "Unit Frames" },
  { id: "target", label: "Target Frame" },
  { id: "roster-frames", label: "Roster Frames" },
  { id: "castbar", label: "Cast Bar" },
  { id: "minimap", label: "Minimap" },
  { id: "quests", label: "Quest Tracker" },
  { id: "chat", label: "Chat / Combat Log" },
  { id: "actionbar", label: "Action Bar" },
];

export interface HudTheme {
  hp: string;
  mana: string;
  xp: string;
  cast: string;
  accent: string;
}

export const DEFAULT_THEME: HudTheme = {
  hp: "#e0473f",
  mana: "#3f7fe0",
  xp: "#c9a13a",
  cast: "#e0a23f",
  accent: "#f5c45a",
};

export const THEME_META: { id: keyof HudTheme; label: string }[] = [
  { id: "hp", label: "Health" },
  { id: "mana", label: "Mana" },
  { id: "xp", label: "Experience" },
  { id: "cast", label: "Cast Bar" },
  { id: "accent", label: "Accent / Frames" },
];

export const SCALE_MIN = 0.6;
export const SCALE_MAX = 1.8;

function clampScale(s: number): number {
  return Math.min(SCALE_MAX, Math.max(SCALE_MIN, Math.round(s * 100) / 100));
}

interface HudState {
  editMode: boolean;
  cameraMode: CameraMode;
  /** Combat mode — fantasy gold hotbar (Layout 3); off = hydra dark (Layout 1). */
  combatMode: boolean;
  /** Active play HUD — cycled with Q (combat / harvest / rts). */
  playHudMode: PlayHudMode;
  widgets: Partial<Record<WidgetId, WidgetCfg>>;
  theme: HudTheme;

  setEditMode: (on: boolean) => void;
  toggleEditMode: () => void;
  setCameraMode: (m: CameraMode) => void;
  setCombatMode: (on: boolean) => void;
  setPlayHudMode: (m: PlayHudMode) => void;
  /** Cycle combat → harvest → rts; returns the new mode. */
  cyclePlayHudMode: () => PlayHudMode;

  moveWidget: (id: WidgetId, dx: number, dy: number) => void;
  setWidgetScale: (id: WidgetId, scale: number) => void;
  setWidgetHidden: (id: WidgetId, hidden: boolean) => void;
  resetWidget: (id: WidgetId) => void;
  resetLayout: () => void;

  setThemeColor: (key: keyof HudTheme, color: string) => void;
  resetTheme: () => void;
}

function patchWidget(
  widgets: Partial<Record<WidgetId, WidgetCfg>>,
  id: WidgetId,
  patch: Partial<WidgetCfg>,
): Partial<Record<WidgetId, WidgetCfg>> {
  const cur = widgets[id] ?? DEFAULT_WIDGET;
  return { ...widgets, [id]: { ...cur, ...patch } };
}

const STORAGE_KEY = "grudge:hud-config";

export const useHudStore = create<HudState>()(
  persist(
    (set) => ({
      editMode: false,
      cameraMode: "mmo",
      combatMode: false,
      playHudMode: "combat",
      widgets: {},
      theme: { ...DEFAULT_THEME },

      setEditMode: (on) => set({ editMode: on }),
      toggleEditMode: () => set((s) => ({ editMode: !s.editMode })),
      setCameraMode: (m) => set({ cameraMode: m }),
      setCombatMode: (on) => set({ combatMode: on }),
      setPlayHudMode: (m) => set({ playHudMode: m }),
      cyclePlayHudMode: () => {
        let next: PlayHudMode = "combat";
        set((s) => {
          next = advancePlayHudMode(s.playHudMode);
          return { playHudMode: next };
        });
        return next;
      },

      moveWidget: (id, dx, dy) => set((s) => ({ widgets: patchWidget(s.widgets, id, { dx, dy }) })),
      setWidgetScale: (id, scale) =>
        set((s) => ({ widgets: patchWidget(s.widgets, id, { scale: clampScale(scale) }) })),
      setWidgetHidden: (id, hidden) => set((s) => ({ widgets: patchWidget(s.widgets, id, { hidden }) })),
      resetWidget: (id) =>
        set((s) => {
          const next = { ...s.widgets };
          delete next[id];
          return { widgets: next };
        }),
      resetLayout: () => set({ widgets: {} }),

      setThemeColor: (key, color) => set((s) => ({ theme: { ...s.theme, [key]: color } })),
      resetTheme: () => set({ theme: { ...DEFAULT_THEME } }),
    }),
    {
      name: STORAGE_KEY,
      version: 3,
      storage: createJSONStorage(() => localStorage),
      // v2 dropped the HUD-local `keybinds` map — action-bar binds now live in
      // the shared bindingsStore. Strip any persisted remnant on rehydrate.
      migrate: (persisted) => {
        const s = (persisted ?? {}) as Record<string, unknown>;
        delete s.keybinds;
        if (s.playHudMode !== "combat" && s.playHudMode !== "harvest" && s.playHudMode !== "rts") {
          s.playHudMode = "combat";
        }
        return s as unknown as HudState;
      },
      // editMode is transient — never persist it.
      partialize: (s) => ({
        cameraMode: s.cameraMode,
        combatMode: s.combatMode,
        playHudMode: s.playHudMode,
        widgets: s.widgets,
        theme: s.theme,
      }),
    },
  ),
);

/** Selector helper: a widget's merged config (defaults applied). */
export function useWidgetCfg(id: WidgetId): WidgetCfg {
  return useHudStore((s) => s.widgets[id] ?? DEFAULT_WIDGET);
}

/** HYDRA hotbar chrome from combat-mode flag. */
export function useCombatHotbarTheme(): CombatHotbarTheme {
  return useHudStore((s) => combatHotbarTheme(s.combatMode));
}
