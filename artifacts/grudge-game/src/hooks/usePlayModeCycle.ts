import { useEffect, useRef } from "react";
import { useHudStore } from "@/state/hudStore";
import { useBindingsStore } from "@/state/bindingsStore";
import { effectiveKey } from "@/lib/hotkeys";
import { isEditableTarget } from "@/lib/hotkeys";
import type { CameraMode } from "@workspace/game-content";

/**
 * Q — cycle combat → harvest → RTS play HUD (shared `play_mode_cycle` bind).
 * Syncs camera mode when entering/leaving RTS.
 */
export function usePlayModeCycle(enabled: boolean, cameraMode: CameraMode) {
  const cycle = useHudStore((s) => s.cyclePlayHudMode);
  const setCameraMode = useHudStore((s) => s.setCameraMode);
  const modeOverrides = useBindingsStore((s) => s.overrides[cameraMode]);
  const cycleRef = useRef(cycle);
  cycleRef.current = cycle;

  useEffect(() => {
    if (!enabled) return;

    const code =
      effectiveKey(modeOverrides, cameraMode, "play_mode_cycle") ??
      effectiveKey(modeOverrides, "action", "play_mode_cycle") ??
      "KeyQ";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isEditableTarget(e.target)) return;
      if (e.code !== code) return;
      e.preventDefault();
      const next = cycleRef.current();
      if (next === "rts") setCameraMode("rts");
      else if (cameraMode === "rts") setCameraMode("action");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, modeOverrides, cameraMode, setCameraMode]);
}