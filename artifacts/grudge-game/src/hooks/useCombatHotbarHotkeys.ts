import { useEffect, useRef } from "react";
import { useHudStore } from "@/state/hudStore";
import { useBindingsStore } from "@/state/bindingsStore";
import { effectiveKey } from "@/lib/hotkeys";
import { isEditableTarget } from "@/lib/hotkeys";
import { skillSlotId } from "@/lib/actionBar";
import { parseShiftDigit, WEAPON_SLOT_COUNT } from "@/components/actionbar/combatHotbarLayout";

export interface CombatHotbarKeyHandlers {
  onWeapon: (index: number) => void;
  onClass?: (index: number) => void;
  onUtility?: (index: number) => void;
  onConsumable?: (index: 0 | 1) => void;
}

/**
 * Live hotkeys for the HYDRA dual-row combat hotbar.
 * Bottom 1–5 weapon · 6–7 consumable · Shift 1–5 class · Shift 6–8 utility.
 */
export function useCombatHotbarHotkeys(handlers: CombatHotbarKeyHandlers, enabled: boolean) {
  const cameraMode = useHudStore((s) => s.cameraMode);
  const modeOverrides = useBindingsStore((s) => s.overrides[cameraMode]);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) return;

    const weaponCodes = new Map<string, number>();
    for (let i = 0; i < WEAPON_SLOT_COUNT; i++) {
      const code = effectiveKey(modeOverrides, cameraMode, skillSlotId(i));
      if (code) weaponCodes.set(code, i);
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || isEditableTarget(e.target)) return;

      if (e.shiftKey) {
        const shift = parseShiftDigit(e.code);
        if (shift) {
          const h = handlersRef.current;
          if (shift.kind === "class") h.onClass?.(shift.index);
          else h.onUtility?.(shift.index);
          e.preventDefault();
          return;
        }
      }

      if (e.code === "Digit6" || e.code === "Digit7") {
        const slot = (e.code === "Digit6" ? 0 : 1) as 0 | 1;
        handlersRef.current.onConsumable?.(slot);
        e.preventDefault();
        return;
      }

      const weaponIdx = weaponCodes.get(e.code);
      if (weaponIdx !== undefined) {
        handlersRef.current.onWeapon(weaponIdx);
        e.preventDefault();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modeOverrides, cameraMode, enabled]);
}