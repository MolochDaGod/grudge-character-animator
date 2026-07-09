import { useEffect } from "react";
import {
  cyclePlayHudMode,
  playHudToStance,
  stanceToPlayHud,
} from "@workspace/game-content";
import { useCharacterStore } from "./useCharacterStore";

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/** Q — cycle combat → harvest → build/RTS stance on /viewer. */
export function usePlayModeCycle() {
  const setStanceMode = useCharacterStore((s) => s.setStanceMode);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isTypingTarget(e.target)) return;
      if (e.code !== "KeyQ") return;
      if (useCharacterStore.getState().currentFormId) return;
      const stance = useCharacterStore.getState().stanceMode;
      const next = playHudToStance(cyclePlayHudMode(stanceToPlayHud(stance)));
      setStanceMode(next);
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setStanceMode]);
}