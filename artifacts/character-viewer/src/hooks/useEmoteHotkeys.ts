import { useEffect } from "react";
import { useCharacterStore } from "./useCharacterStore";
import { EMOTE_BY_NUM } from "../types/emotes";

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
 * Global hotkeys for emotes: Numpad1-9 and Digit1-9 trigger the bound emote
 * clip. Ignored while typing in a form field.
 */
export function useEmoteHotkeys() {
  const setCurrentAnim = useCharacterStore((s) => s.setCurrentAnim);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(document.activeElement)) return;
      // While a worge form is active, 1-5 are its ability hotkeys — yield to forms.
      if (useCharacterStore.getState().currentFormId) return;
      const m = /^(?:Numpad|Digit)([1-9])$/.exec(e.code);
      if (!m) return;
      const emote = EMOTE_BY_NUM[parseInt(m[1], 10)];
      if (!emote) return;
      e.preventDefault();
      setCurrentAnim(emote.clip);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setCurrentAnim]);
}
