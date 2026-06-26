import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { type CameraMode } from "@workspace/game-content";

/* ============================================================================
 * Custom keyboard/mouse binding overrides for the Controller configurator
 * (/game/controller). Layered on top of the read-only DEFAULT_BINDINGS from
 * @workspace/game-content: an entry present here for an (mode, actionId) wins;
 * a value of `null` means the player explicitly unbound it; an absent entry
 * falls through to the shipped default.
 *
 * This is the ONE durable "settings" store for hotkeys — the single keybind
 * source for every surface. The Controller configurator (/game/controller), the
 * HUD options keybind tab (/game/hud), and the live /world keyboard driver
 * (useWorldInput.ts) all resolve action-bar keys from here (via lib/actionBar.ts
 * + lib/hotkeys.ts), so a remap made anywhere is THE remap everywhere with no
 * duplicate/shadow key maps to drift out of sync.
 * ========================================================================== */

/** actionId -> KeyboardEvent.code / "Mouse{n}" / null (explicitly unbound). */
export type KeyOverrides = Partial<Record<string, string | null>>;

export interface BindingsState {
  overrides: Record<CameraMode, KeyOverrides>;
  /** Bind an action to a code (or null to explicitly unbind it). */
  setBinding: (mode: CameraMode, actionId: string, code: string | null) => void;
  /** Drop the override so the action reverts to its shipped default. */
  clearBinding: (mode: CameraMode, actionId: string) => void;
  /** Revert every override in one camera mode to defaults. */
  resetMode: (mode: CameraMode) => void;
  /** Revert all overrides in all modes to defaults. */
  resetAll: () => void;
}

const emptyOverrides = (): Record<CameraMode, KeyOverrides> => ({
  action: {},
  mmo: {},
  rts: {},
});

export const useBindingsStore = create<BindingsState>()(
  persist(
    (set) => ({
      overrides: emptyOverrides(),
      setBinding: (mode, actionId, code) =>
        set((s) => ({
          overrides: {
            ...s.overrides,
            [mode]: { ...s.overrides[mode], [actionId]: code },
          },
        })),
      clearBinding: (mode, actionId) =>
        set((s) => {
          const next = { ...s.overrides[mode] };
          delete next[actionId];
          return { overrides: { ...s.overrides, [mode]: next } };
        }),
      resetMode: (mode) =>
        set((s) => ({ overrides: { ...s.overrides, [mode]: {} } })),
      resetAll: () => set({ overrides: emptyOverrides() }),
    }),
    {
      name: "grudge-bindings",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Guarantee all three camera-mode buckets always exist after rehydrate.
      migrate: (persisted) => {
        const s = (persisted ?? {}) as Partial<BindingsState>;
        const o = (s.overrides ?? {}) as Partial<Record<CameraMode, KeyOverrides>>;
        return {
          ...s,
          overrides: {
            action: o.action ?? {},
            mmo: o.mmo ?? {},
            rts: o.rts ?? {},
          },
        } as BindingsState;
      },
    },
  ),
);
