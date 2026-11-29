import { useEffect, useRef } from "react";
import { stanceToPlayHud } from "@workspace/game-content";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";
import { useSkillBindings } from "./useSkillBindings";
import { fireBoundSkill } from "./useSkillHotkeys";
import { fireWeaponSkill } from "./useWeaponSkillActions";
import {
  useEquippedWeaponSkills,
  WEAPON_SKILL_SLOT_KEYS,
} from "./useWeaponSkillHotkeys";
import {
  parseClassSkillKey,
  parseShiftDigit,
  resolveViewerClassSlots,
} from "../lib/playHudStudioSlots";

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

export interface PlayHudStudioHotkeyHandlers {
  onHarvestSlot?: (index: number) => void;
  onConsumable?: (index: 0 | 1) => void;
  onUtility?: (index: number) => void;
}

/**
 * Mode-aware hotkeys for PlayHudStudio / Foundry combat HUD.
 *
 * Combat:
 *   1–6 weapon · 7–8 consumable
 *   F · R · ⇧1–⇧4 class skills (fly remapped to class)
 *   Z/X/C class 0–2 · ⇧6–⇧8 utility
 * Harvest: 1–8 gather actions (equip + mixer swing + VFX).
 */
export function usePlayHudStudioHotkeys(handlers: PlayHudStudioHotkeyHandlers = {}) {
  const weaponSkills = useEquippedWeaponSkills();
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const fireClassSlot = (index: number) => {
      const classId = useGrudgeStore.getState().classId;
      const slots = resolveViewerClassSlots(
        classId,
        useSkillBindings.getState().byClass,
      );
      const slot = slots[index];
      if (slot) fireBoundSkill(slot.name);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (useCharacterStore.getState().currentFormId) return;

      const playMode = stanceToPlayHud(useCharacterStore.getState().stanceMode);

      // Class skills always available (F/R/⇧1–4) — not fly
      const classIdx = parseClassSkillKey(e.code, e.shiftKey);
      if (classIdx != null) {
        // Avoid stealing plain Digit1–4 when not shift (those are weapon)
        if (
          e.shiftKey ||
          e.code === "KeyF" ||
          e.code === "KeyR" ||
          e.code === "KeyZ" ||
          e.code === "KeyX" ||
          e.code === "KeyC"
        ) {
          fireClassSlot(classIdx);
          e.preventDefault();
          return;
        }
      }

      if (playMode === "harvest") {
        if (e.shiftKey) {
          const shift = parseShiftDigit(e.code);
          if (shift?.kind === "utility") {
            handlersRef.current.onUtility?.(shift.index);
            e.preventDefault();
          }
          return;
        }
        const m = e.code.match(/^Digit([1-8])$/);
        if (!m) return;
        handlersRef.current.onHarvestSlot?.(Number(m[1]) - 1);
        e.preventDefault();
        return;
      }

      if (playMode !== "combat") return;

      if (e.shiftKey) {
        const shift = parseShiftDigit(e.code);
        if (!shift) return;
        if (shift.kind === "utility") handlersRef.current.onUtility?.(shift.index);
        e.preventDefault();
        return;
      }

      if (e.code === "Digit7" || e.code === "Digit8") {
        handlersRef.current.onConsumable?.(
          (e.code === "Digit7" ? 0 : 1) as 0 | 1,
        );
        e.preventDefault();
        return;
      }

      const weaponIdx = WEAPON_SKILL_SLOT_KEYS.indexOf(
        e.code as (typeof WEAPON_SKILL_SLOT_KEYS)[number],
      );
      if (weaponIdx >= 0 && weaponIdx < 5) {
        const skill = weaponSkills[weaponIdx];
        if (skill) {
          fireWeaponSkill(skill);
          e.preventDefault();
        }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [weaponSkills]);
}
