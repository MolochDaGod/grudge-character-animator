import { useEffect, useRef } from "react";
import { useHudStore } from "@/state/hudStore";
import {
  SLOT_ACTIONS,
  codeFromKeyEvent,
  defaultKeyFor,
  isEditableTarget,
} from "@/lib/hudInput";

/* ============================================================================
 * useHudHotkeys — live WoW-style action-bar hotkeys.
 *
 * Listens on window for keydown, resolves the pressed key to an action-bar slot
 * via the merged binding map (user overrides over slot defaults), and fires that
 * slot. Best-practice details:
 *  - matches KeyboardEvent.code (physical key, layout-independent)
 *  - honours modifier combos captured by the keybind UI ("Shift+Digit1")
 *  - ignores repeats and presses while typing in a field
 *  - disabled while the options menu is open (so capture/typing never fires casts)
 *  - preventDefault only when a bound slot actually matches
 * ========================================================================== */

export function useHudHotkeys(onSlot: (index: number) => void, enabled: boolean) {
  const keybinds = useHudStore((s) => s.keybinds);
  const cameraMode = useHudStore((s) => s.cameraMode);
  const onSlotRef = useRef(onSlot);
  onSlotRef.current = onSlot;

  useEffect(() => {
    if (!enabled) return;

    // code → slot index, rebuilt when bindings or camera mode change.
    const map = new Map<string, number>();
    SLOT_ACTIONS.forEach((slot, i) => {
      const code = keybinds[slot.id] ?? defaultKeyFor(cameraMode, slot.id);
      if (code) map.set(code, i);
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isEditableTarget(e.target)) return;
      const code = codeFromKeyEvent(e);
      if (!code) return;
      const idx = map.get(code);
      if (idx === undefined) return;
      e.preventDefault();
      onSlotRef.current(idx);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keybinds, cameraMode, enabled]);
}
