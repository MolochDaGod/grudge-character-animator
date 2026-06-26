import { useEffect, useRef } from "react";
import { useHudStore } from "@/state/hudStore";
import { useBindingsStore } from "@/state/bindingsStore";
import { buildSkillCodeMap } from "@/lib/actionBar";
import { isEditableTarget } from "@/lib/hotkeys";

/* ============================================================================
 * useHudHotkeys — live action-bar hotkeys for the Game HUD.
 *
 * Resolves the pressed key to one of the six action-bar slots through the ONE
 * shared keybind source (`bindingsStore` overrides over game-content
 * `DEFAULT_BINDINGS`, scoped to the active camera mode). A rebind made in the
 * Controller or the HUD options is THE rebind here too — no shadow key map.
 *  - matches KeyboardEvent.code (physical key, layout-independent), mirroring
 *    the /world driver so a slot fires identically in both surfaces
 *  - ignores repeats and presses while typing in a field
 *  - disabled while the options menu is open (so capture/typing never fires)
 * ========================================================================== */

export function useHudHotkeys(onSlot: (index: number) => void, enabled: boolean) {
  const cameraMode = useHudStore((s) => s.cameraMode);
  const modeOverrides = useBindingsStore((s) => s.overrides[cameraMode]);
  const onSlotRef = useRef(onSlot);
  onSlotRef.current = onSlot;

  useEffect(() => {
    if (!enabled) return;

    const map = buildSkillCodeMap(modeOverrides, cameraMode);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isEditableTarget(e.target)) return;
      const idx = map.get(e.code);
      if (idx === undefined) return;
      e.preventDefault();
      onSlotRef.current(idx);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modeOverrides, cameraMode, enabled]);
}
