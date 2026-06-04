// Global keyboard + game-controller listener for GRUDGE skill hotkeys.
//
// Reads the active class's skill bindings (see useSkillBindings). On a matching
// key press OR gamepad button press it plays the bound animation clip and fires
// the skill's effect through the existing useSkillEffects seam. Stores are read
// via getState() inside the listeners so the handlers never go stale and don't
// need to re-subscribe on every binding change.
import { useEffect } from "react";
import { useCharacterStore } from "./useCharacterStore";
import { useGrudgeStore } from "./useGrudgeStore";
import { useSkillEffects } from "./useSkillEffects";
import { useSkillBindings } from "./useSkillBindings";
import { getClass, findSkillInClass } from "../types/grudgeClasses";
import { findClip } from "../types/animLibrary";

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
}

/**
 * Fire a bound skill by name for the active class: play its assigned animation
 * (if any) and dispatch its placeholder effect. Exported so the Forge panel's
 * "test" buttons and the on-screen hotbar can trigger the exact same path.
 */
export function fireBoundSkill(skillName: string): void {
  const classId = useGrudgeStore.getState().classId;
  if (!classId) return;
  const cls = getClass(classId);
  if (!cls) return;
  const found = findSkillInClass(cls, skillName);
  if (!found) return;

  const binding = useSkillBindings.getState().bindingFor(classId, skillName);
  const clip = findClip(binding.animFile);
  if (clip) useCharacterStore.getState().setCurrentAnim(clip);

  useSkillEffects.getState().fire(found.skill, {
    classId,
    tier: found.tier,
    color: cls.color,
  });
}

export function useSkillHotkeys(): void {
  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(document.activeElement)) return;
      const classId = useGrudgeStore.getState().classId;
      if (!classId) return;
      const binds = useSkillBindings.getState().bindingsFor(classId);
      const hit = Object.entries(binds).find(([, b]) => b.key === e.code);
      if (!hit) return;
      e.preventDefault();
      fireBoundSkill(hit[0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Gamepad — poll on rAF, fire on the rising edge of each button.
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    let raf = 0;
    const prev: boolean[] = [];
    const poll = () => {
      const pads = navigator.getGamepads();
      const gp = Array.from(pads).find((p) => p) ?? null;
      if (gp) {
        const classId = useGrudgeStore.getState().classId;
        if (classId) {
          const binds = useSkillBindings.getState().bindingsFor(classId);
          gp.buttons.forEach((btn, i) => {
            const pressed = btn.pressed || btn.value > 0.5;
            if (pressed && !prev[i]) {
              const hit = Object.entries(binds).find(([, b]) => b.pad === i);
              if (hit) fireBoundSkill(hit[0]);
            }
            prev[i] = pressed;
          });
        }
      }
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, []);
}
