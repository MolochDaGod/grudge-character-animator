import { useEffect } from "react";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
}

/**
 * Worge form hotkeys:
 *  - Shift+1/2/3  → transform into the form slotted there (press the active
 *                   slot again to revert to the humanoid).
 *  - 1-5 (plain)  → fire the active form's ability (only while transformed;
 *                   the emote hook yields 1-5 to forms while a form is active).
 * Ignored while typing in a form field.
 */
export function useFormHotkeys() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(document.activeElement)) return;
      const cls = useGrudgeStore.getState().classId;
      if (!cls && !useCharacterStore.getState().currentFormId) return;
      const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (!m) return;
      const n = parseInt(m[1], 10);
      const store = useCharacterStore.getState();

      if (e.shiftKey) {
        if (n >= 1 && n <= 3) {
          e.preventDefault();
          e.stopImmediatePropagation();
          store.activateFormSlot(n as 1 | 2 | 3);
        }
        return;
      }

      if (store.currentFormId && n >= 1 && n <= 5) {
        e.preventDefault();
        store.fireFormAbility(n);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
