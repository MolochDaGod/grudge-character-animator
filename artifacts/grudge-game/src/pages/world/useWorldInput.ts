import { useEffect, useRef } from "react";
import {
  clearPreview,
  moveInput,
  requestAttack,
  requestDodge,
  requestSkill,
  type DodgeDir,
} from "./worldStore";
import {
  DODGE_KEY_CODE,
  SKILL_KEY_CODES,
  STOP_KEY_CODE,
  type WorldSkill,
} from "./worldSkills";

// Keyboard driver: WASD / arrow keys -> movement intent, Shift -> sprint, Space
// -> attack, C -> dodge (direction from current move intent), Q/E/R/F/G/T -> the
// equipped loadout's weapon skills, X -> stop preview / resume locomotion. Writes
// directly to the mutable worldStore singletons (no React re-render). On-screen
// HUD buttons cover the same intents for touch/no-keyboard use; mouse-look +
// wheel-zoom are handled in CameraRig (needs the GL canvas).
//
// NOTE: this owns its own window keydown/up listeners scoped to the world route.
// Per the project's global-hotkey convention it deliberately avoids the Digit /
// Numpad 1-9 range (reserved elsewhere for emotes) — skills live on letter keys.
//
// `skills` is the live list derived from the equipped loadout; a ref keeps the
// keydown closure reading the current list without re-binding listeners.
export function useWorldInput(skills: WorldSkill[]): void {
  const skillsRef = useRef(skills);
  skillsRef.current = skills;

  useEffect(() => {
    const setFromCode = (code: string, down: boolean): boolean => {
      switch (code) {
        case "KeyW":
        case "ArrowUp":
          moveInput.fwd = down;
          return true;
        case "KeyS":
        case "ArrowDown":
          moveInput.back = down;
          return true;
        case "KeyA":
        case "ArrowLeft":
          moveInput.left = down;
          return true;
        case "KeyD":
        case "ArrowRight":
          moveInput.right = down;
          return true;
        case "ShiftLeft":
        case "ShiftRight":
          moveInput.sprint = down;
          return true;
        default:
          return false;
      }
    };

    // Dodge in the current movement direction; a standing dodge is a backstep.
    const dodgeDirFromInput = (): DodgeDir => {
      if (moveInput.fwd) return "f";
      if (moveInput.back) return "b";
      if (moveInput.left) return "l";
      if (moveInput.right) return "r";
      return "b";
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Space") {
        requestAttack();
        e.preventDefault();
        return;
      }
      if (e.code === DODGE_KEY_CODE) {
        requestDodge(dodgeDirFromInput());
        e.preventDefault();
        return;
      }
      if (e.code === STOP_KEY_CODE) {
        clearPreview();
        e.preventDefault();
        return;
      }
      const slot = (SKILL_KEY_CODES as readonly string[]).indexOf(e.code);
      if (slot >= 0) {
        const skill = skillsRef.current[slot];
        if (skill) requestSkill(skill.baked);
        e.preventDefault();
        return;
      }
      if (setFromCode(e.code, true)) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (setFromCode(e.code, false)) e.preventDefault();
    };
    const onBlur = () => {
      moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = moveInput.sprint = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
