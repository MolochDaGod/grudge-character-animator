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
  CLASS_SLOT_KEY_CODES,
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
 * Mode-aware hotkeys for PlayHudStudio on /viewer.
 * Combat: 1–5 weapon · 6–7 consumable · ⇧1–⇧5 class · ⇧6–⇧8 utility · Z/X/C class 0–2.
 * Harvest: 1–8 quick actions. RTS: none (selection is click-only).
 */
export function usePlayHudStudioHotkeys(handlers: PlayHudStudioHotkeyHandlers = {}) {
  const weaponSkills = useEquippedWeaponSkills();
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    const fireClassSlot = (index: number) => {
      const classId = useGrudgeStore.getState().classId;
      const slots = resolveViewerClassSlots(classId, useSkillBindings.getState().byClass);
      const slot = slots[index];
      if (slot) fireBoundSkill(slot.name);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (useCharacterStore.getState().currentFormId) return;

      const playMode = stanceToPlayHud(useCharacterStore.getState().stanceMode);

      if (playMode === "harvest") {
        const m = e.code.match(/^Digit([1-8])$/);
        if (!m) return;
        const idx = Number(m[1]) - 1;
        handlersRef.current.onHarvestSlot?.(idx);
        e.preventDefault();
        return;
      }

      if (playMode !== "combat") return;

      if (e.shiftKey) {
        const shift = parseShiftDigit(e.code);
        if (!shift) return;
        if (shift.kind === "class") fireClassSlot(shift.index);
        else handlersRef.current.onUtility?.(shift.index);
        e.preventDefault();
        return;
      }

      const zxc = CLASS_SLOT_KEY_CODES.indexOf(e.code as (typeof CLASS_SLOT_KEY_CODES)[number]);
      if (zxc >= 0) {
        fireClassSlot(zxc);
        e.preventDefault();
        return;
      }

      if (e.code === "Digit6" || e.code === "Digit7") {
        handlersRef.current.onConsumable?.((e.code === "Digit6" ? 0 : 1) as 0 | 1);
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