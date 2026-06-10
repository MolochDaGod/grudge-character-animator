import { useEffect, useRef } from "react";
import {
  clearPreview,
  moveInput,
  parkour,
  requestAttack,
  requestDodge,
  requestForceBlast,
  requestJump,
  requestSkill,
  type DodgeDir,
} from "./worldStore";
import {
  DODGE_KEY_CODE,
  SKILL_KEY_CODES,
  STOP_KEY_CODE,
  type WorldSkill,
} from "./worldSkills";
import {
  classifyBindInput,
  resolveSkillClip,
  resolveSkillBlend,
  setBinding,
  type BindTarget,
} from "./animBindings";
import { createDoubleTapState, registerTap, type TapDir } from "./inputMath";

// Keyboard driver for the world sandbox. WASD / arrows -> movement intent, Shift
// -> sprint, Space -> JUMP, V -> attack, C -> dodge, B / N -> force push / pull,
// X -> stop preview, Digit/Numpad 1-5 -> weapon-skill slots (binding-aware),
// Q/E/R/F/G/T -> the equipped loadout's derived skills, Esc -> cancel binding.
// Writes directly to the mutable worldStore singletons (no React re-render). HUD
// buttons cover the same intents; mouse-look + zoom live in CameraRig.
//
// CAPTURE MODE (anim-test binding tool): while `capture.isArmed()` is true the
// NEXT recognised input is classified (classifyBindInput) and the selected clip
// is bound to that slot; all keys are swallowed during capture so nothing acts.
//
// NOTE: this owns window keydown/up listeners scoped to the world route. Weapon
// skills sit on Digit 1-5 HERE by design — the global emote convention (Digit
// 1-9) does not apply on /world (emotes aren't wired there).

const ATTACK_KEY_CODE = "KeyV";
const PUSH_KEY_CODE = "KeyB";
const PULL_KEY_CODE = "KeyN";

// Double-tap a movement key (within DOUBLE_TAP_MS) -> directional dodge/dash:
// ww -> dash forward, ss -> backstep, aa -> roll left, dd -> roll right. Reuses
// the existing directional dodge system (requestDodge); a single tap is plain
// movement, unaffected.
const TAP_DIR_BY_CODE: Record<string, TapDir> = {
  KeyW: "f", ArrowUp: "f",
  KeyS: "b", ArrowDown: "b",
  KeyA: "l", ArrowLeft: "l",
  KeyD: "r", ArrowRight: "r",
};
const DOUBLE_TAP_MS = 280;

// Digit/Numpad 1-5 -> weapon-skill slot index 0..4.
const SKILL_SLOT_BY_CODE: Record<string, number> = {
  Digit1: 0, Numpad1: 0,
  Digit2: 1, Numpad2: 1,
  Digit3: 2, Numpad3: 2,
  Digit4: 3, Numpad4: 3,
  Digit5: 4, Numpad5: 4,
};

export interface WorldCapture {
  /** True while the panel has armed "Set" and is waiting for the next input. */
  isArmed: () => boolean;
  /** The baked clip (no `.json`) currently selected to bind, or null. */
  clip: () => string | null;
  /** Called with the captured target (bound) or null (cancelled / no clip). */
  onResult: (target: BindTarget | null) => void;
}

export function useWorldInput(skills: WorldSkill[], capture?: WorldCapture): void {
  const skillsRef = useRef(skills);
  skillsRef.current = skills;
  const captureRef = useRef(capture);
  captureRef.current = capture;

  useEffect(() => {
    // Per-mount double-tap tracker for the directional dodges.
    const tap = createDoubleTapState();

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
        case "KeyZ":
          // Parkour climb: held to scale a wall (only acts while parkour is on).
          parkour.climb = down;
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

      // ── Capture mode: intercept the next input to bind the selected clip ──────
      const cap = captureRef.current;
      if (cap && cap.isArmed()) {
        if (e.code === "Escape") {
          cap.onResult(null);
          e.preventDefault();
          return;
        }
        const target = classifyBindInput(e);
        if (target) {
          const clip = cap.clip();
          if (clip) setBinding(target, clip);
          cap.onResult(target);
        }
        // Swallow ALL keys during capture so nothing acts mid-bind.
        e.preventDefault();
        return;
      }

      if (e.code === "Space") {
        requestJump();
        e.preventDefault();
        return;
      }
      if (e.code === ATTACK_KEY_CODE) {
        requestAttack();
        e.preventDefault();
        return;
      }
      if (e.code === PUSH_KEY_CODE) {
        requestForceBlast("push");
        e.preventDefault();
        return;
      }
      if (e.code === PULL_KEY_CODE) {
        requestForceBlast("pull");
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

      // Number-row weapon-skill slots (binding override, else the derived skill).
      const numSlot = SKILL_SLOT_BY_CODE[e.code];
      if (numSlot !== undefined) {
        const rel = resolveSkillClip(numSlot, skillsRef.current[numSlot]?.baked);
        if (rel)
          requestSkill(
            rel,
            true,
            skillsRef.current[numSlot]?.id ?? null,
            resolveSkillBlend(numSlot),
          );
        e.preventDefault();
        return;
      }

      // Letter-key skills (the loadout's derived list).
      const slot = (SKILL_KEY_CODES as readonly string[]).indexOf(e.code);
      if (slot >= 0) {
        const skill = skillsRef.current[slot];
        if (skill) requestSkill(skill.baked, true, skill.id);
        e.preventDefault();
        return;
      }
      // Double-tap a direction -> directional dodge/dash (additive to movement).
      const tapDir = TAP_DIR_BY_CODE[e.code];
      if (tapDir && registerTap(tap, tapDir, performance.now(), DOUBLE_TAP_MS)) {
        requestDodge(tapDir);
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
