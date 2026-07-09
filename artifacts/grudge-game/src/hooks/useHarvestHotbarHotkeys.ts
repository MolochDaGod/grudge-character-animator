import { useEffect, useRef } from "react";
import { isEditableTarget } from "@/lib/hotkeys";
import { HARVEST_HOTBAR_SLOT_COUNT } from "@/lib/ownedTools";

/** Digit1–8 for the harvest hotbar (Layout 4). */
export function useHarvestHotbarHotkeys(
  onSlot: (index: number) => void,
  enabled: boolean,
) {
  const onSlotRef = useRef(onSlot);
  onSlotRef.current = onSlot;

  useEffect(() => {
    if (!enabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isEditableTarget(e.target)) return;
      const m = e.code.match(/^Digit([1-8])$/);
      if (!m) return;
      const idx = Number(m[1]) - 1;
      if (idx < 0 || idx >= HARVEST_HOTBAR_SLOT_COUNT) return;
      e.preventDefault();
      onSlotRef.current(idx);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}