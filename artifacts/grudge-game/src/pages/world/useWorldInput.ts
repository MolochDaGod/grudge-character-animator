import { useEffect, useMemo, useRef } from "react";
import { type CameraMode } from "@workspace/game-content";
import {
  camState,
  clearPreview,
  cycleSoftLock,
  modifier,
  moveInput,
  requestAerialEvade,
  requestCoverToggle,
  requestAttack,
  requestDodge,
  requestForceBlast,
  requestHeavyAttack,
  requestJump,
  requestSkill,
  requestSlide,
  setBlockHold,
  type DodgeDir,
} from "./worldStore";
import {
  DODGE_KEY_CODE,
  STOP_KEY_CODE,
  type WorldSkill,
} from "./worldSkills";
import { VFX_SANDBOX_SHORTCUTS } from "@workspace/game-content";
import { buildSkillCodeMap } from "@/lib/actionBar";
import { effectiveKey } from "@/lib/hotkeys";
import { useBindingsStore } from "@/state/bindingsStore";
import { usePanelStore } from "@/state/panelStore";
import { deployCatalogEffect } from "./fantasyVfx";
import {
  classifyBindInput,
  resolveSkillClip,
  resolveSkillBlend,
  setBinding,
  type BindTarget,
} from "./animBindings";
import { createDoubleTapState, registerTap, type TapDir } from "./inputMath";
import { CLASS_SLOT_KEY_CODES } from "./worldClassSkills";
import { parseShiftDigit } from "@/components/actionbar/combatHotbarLayout";

// Keyboard driver for the world sandbox. WASD / arrows -> movement intent, Shift
// -> sprint, Left Alt while sprinting -> slide, Space -> JUMP, V -> attack,
// C -> dodge, G -> wall grab/climb, B / N -> force push / pull,
// -> sprint toggle, Ctrl -> crouch toggle, Space -> JUMP, V -> attack, C -> dodge,
// X -> stop preview, the six action-bar SKILL slots -> the equipped loadout's
// derived skills (keys come from the SHARED keybind source, mode-aware: default
// Digit1..6 in action/mmo, the rts bar in rts), Esc -> cancel binding.
// Writes directly to the mutable worldStore singletons (no React re-render). HUD
// buttons cover the same intents; mouse-look + zoom live in CameraRig.
//
// CAPTURE MODE (anim-test binding tool): while `capture.isArmed()` is true the
// NEXT recognised input is classified (classifyBindInput) and the selected clip
// is bound to that slot; all keys are swallowed during capture so nothing acts.
//
// NOTE: this owns window keydown/up listeners scoped to the world route. The skill
// slots no longer hardcode their keys — they read bindingsStore + game-content
// skill_1..6 through lib/actionBar, the SAME source the Panel/HUD/Controller use.

const ATTACK_KEY_CODE = "KeyV";
const PUSH_KEY_CODE = "KeyB";
const PULL_KEY_CODE = "KeyN";

// Double-tap W/A/S/D (or arrows) within DOUBLE_TAP_MS → directional dodge
// (dodge_fwd / dodge_back / dodge_l / dodge_r). First tap still starts move.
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

function sandboxKeyToCode(key: string): string | null {
  if (key === "Space") return "Space";
  if (key.length === 1 && key >= "0" && key <= "9") return `Digit${key}`;
  if (key.length === 1) return `Key${key.toUpperCase()}`;
  return null;
}

const VFX_BY_CODE = new Map<string, string>();
for (const row of VFX_SANDBOX_SHORTCUTS) {
  if (!row.effectId) continue;
  const code = sandboxKeyToCode(row.key);
  if (code) VFX_BY_CODE.set(code, row.effectId);
}

export interface WorldCapture {
  /** True while the panel has armed "Set" and is waiting for the next input. */
  isArmed: () => boolean;
  /** The baked clip (no `.json`) currently selected to bind, or null. */
  clip: () => string | null;
  /** Called with the captured target (bound) or null (cancelled / no clip). */
  onResult: (target: BindTarget | null) => void;
}

export interface CombatHotbarHandlers {
  onConsumable?: (slot: 0 | 1) => void;
  onShiftClass?: (slot: number) => void;
  onShiftUtility?: (slot: number) => void;
}

export function useWorldInput(
  skills: (WorldSkill | null)[],
  mode: CameraMode,
  capture?: WorldCapture,
  classSkills?: (WorldSkill | null)[],
  classBarEnabled = false,
  onClassCast?: (slot: number) => void,
  combatHandlers?: CombatHotbarHandlers,
): void {
  const skillsRef = useRef(skills);
  skillsRef.current = skills;
  const classSkillsRef = useRef(classSkills);
  classSkillsRef.current = classSkills;
  const classBarEnabledRef = useRef(classBarEnabled);
  classBarEnabledRef.current = classBarEnabled;
  const onClassCastRef = useRef(onClassCast);
  onClassCastRef.current = onClassCast;
  const combatHandlersRef = useRef(combatHandlers);
  combatHandlersRef.current = combatHandlers;
  const captureRef = useRef(capture);
  captureRef.current = capture;

  // The six action-bar skill slots resolve through the SHARED keybind source
  // (game-content skill_1..6 + bindingsStore overrides), mode-aware. Held in a
  // ref so the mount-scoped keydown listener always sees the current map.
  const modeOverrides = useBindingsStore((s) => s.overrides[mode]);
  const skillCodeMap = useMemo(
    () => buildSkillCodeMap(modeOverrides, mode),
    [modeOverrides, mode],
  );
  const skillCodeMapRef = useRef(skillCodeMap);
  skillCodeMapRef.current = skillCodeMap;

  const blockKey = useMemo(
    () => effectiveKey(modeOverrides, mode, "block"),
    [modeOverrides, mode],
  );
  const blockKeyRef = useRef(blockKey);
  blockKeyRef.current = blockKey;

  const inventoryKey = useMemo(
    () => effectiveKey(modeOverrides, mode, "inventory"),
    [modeOverrides, mode],
  );
  const inventoryKeyRef = useRef(inventoryKey);
  inventoryKeyRef.current = inventoryKey;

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
        case "AltLeft":
        case "AltRight":
          modifier.alt = down;
          return true;
        case "AltLeft":
        case "AltRight":
          modifier.alt = down;
          // Sprint + Alt on ground = slide. Alt while climbing = wall jump off
          // (handled in GameCharacter via modifier.alt edge + climb latch).
          if (down && moveInput.sprint) requestSlide();
          return true;
        case "KeyG":
          // Aerial evade (air dodge) is edge-triggered on keydown below.
          // No hold state — wall climb uses W while latched / into-wall press.
        case "KeyZ":
          // Parkour climb when class bar slot Z is empty (class cast wins on keydown).
          if (!down || !classBarEnabledRef.current || !classSkillsRef.current?.[0]) {
            parkour.climb = down;
          }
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

      const invCode = inventoryKeyRef.current;
      if (invCode && e.code === invCode) {
        usePanelStore.getState().toggleMainPanelOpen();
        e.preventDefault();
        return;
      }

      if (usePanelStore.getState().mainPanelOpen) {
        if (e.code === "Escape") {
          usePanelStore.getState().setMainPanelOpen(false);
          e.preventDefault();
        }
        return;
      }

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

      // Alt + sandbox hotkey → deploy catalog VFX (mirrors vfxgrudge.puter.site).
      if (e.altKey) {
        const effectId = VFX_BY_CODE.get(e.code);
        if (effectId) {
          deployCatalogEffect(effectId, "auto");
          e.preventDefault();
          return;
        }
      }

      if (e.code === "Tab") {
        cycleSoftLock();
        e.preventDefault();
        return;
      }
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        moveInput.sprint = !moveInput.sprint;
        e.preventDefault();
        return;
      }
      if (e.code === "ControlLeft" || e.code === "ControlRight") {
        moveInput.crouch = !moveInput.crouch;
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

      // Shift + 1..8 — class row (⇧1–⇧5) and utility row (⇧6–⇧8).
      if (e.shiftKey) {
        const shift = parseShiftDigit(e.code);
        if (shift) {
          const h = combatHandlersRef.current;
          if (shift.kind === "class" && classBarEnabledRef.current) {
            if (h?.onShiftClass) h.onShiftClass(shift.index);
            else onClassCastRef.current?.(shift.index);
          } else if (shift.kind === "utility") {
            h?.onShiftUtility?.(shift.index);
          }
          e.preventDefault();
          return;
        }
      }

      if (e.code === "Digit6" || e.code === "Digit7") {
        const slot = e.code === "Digit6" ? 0 : 1;
        combatHandlersRef.current?.onConsumable?.(slot as 0 | 1);
        e.preventDefault();
        return;
      }

      // Class skill bar (Z/X/C) — takes priority over dodge/stop when assigned.
      if (classBarEnabledRef.current) {
        const classIdx = CLASS_SLOT_KEY_CODES.indexOf(e.code as (typeof CLASS_SLOT_KEY_CODES)[number]);
        if (classIdx >= 0) {
          const skill = classSkillsRef.current?.[classIdx];
          if (skill?.baked || skill?.cast?.windup) {
            if (onClassCastRef.current) onClassCastRef.current(classIdx);
            else
              requestSkill(
                skill.cast?.windup ?? skill.baked!,
                true,
                skill.id,
                skill.blend,
                skill.cast?.extend ?? 1,
                skill.cast?.follow ?? null,
              );
            e.preventDefault();
            return;
          }
        }
      }

      if (e.code === DODGE_KEY_CODE) {
        requestDodge(dodgeDirFromInput());
        e.preventDefault();
        return;
      }
      // Aerial evade / air dodge — G (last 1.8s of aerial_evade, 1.5s invuln).
      if (e.code === "KeyG") {
        requestAerialEvade();
        e.preventDefault();
        return;
      }
      // Cover / sneak — Left Ctrl near walls/fences (toggle enter/exit).
      // RMB focus does NOT exit cover (corner peeks). Skills exit in GameCharacter.
      if (e.code === "ControlLeft" || e.code === "ControlRight") {
        requestCoverToggle();
        e.preventDefault();
        return;
      }
      if (e.code === STOP_KEY_CODE) {
        clearPreview();
        e.preventDefault();
        return;
      }
      const blockCode = blockKeyRef.current;
      if (blockCode && e.code === blockCode) {
        setBlockHold(true);
        e.preventDefault();
        return;
      }

      // Action-bar skill slots — one mode-aware map from the shared keybind
      // source (binding override on the slot's clip wins, else the derived skill).
      const skillSlot = skillCodeMapRef.current.get(e.code);
      if (skillSlot !== undefined) {
        const skill = skillsRef.current[skillSlot];
        const strike = resolveSkillClip(skillSlot, skill?.baked);
        const rel = skill?.cast?.windup ?? strike;
        if (rel)
          requestSkill(
            rel,
            true,
            skill?.id ?? null,
            resolveSkillBlend(skillSlot, skill?.id, skill?.animKey),
            skill?.cast?.extend ?? 1,
            skill?.cast?.follow ?? null,
          );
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
      const blockCode = blockKeyRef.current;
      if (blockCode && e.code === blockCode) {
        setBlockHold(false);
        e.preventDefault();
        return;
      }
      if (e.code === "AltLeft" || e.code === "AltRight") {
        const wasAlt = modifier.alt;
        modifier.alt = false;
        const moving =
          moveInput.fwd || moveInput.back || moveInput.left || moveInput.right;
        if (wasAlt && moveInput.sprint && moving) requestSlide();
        e.preventDefault();
        return;
      }
      if (setFromCode(e.code, false)) e.preventDefault();
    };
    const onBlur = () => {
      moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = false;
      moveInput.sprint = false;
      moveInput.crouch = false;
      modifier.alt = false;
      setBlockHold(false);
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

  // ── Gamepad driver (standard mapping) ──────────────────────────────────────
  // Polls on rAF and feeds the SAME worldStore intents the keyboard/HUD drive, so
  // pad and key/mouse stay consistent. Left stick -> movement booleans; right
  // stick -> the same camState yaw/height the mouse-look drives; face/shoulder
  // buttons + triggers -> jump / dodge / attack / stop / force / first two skill
  // slots. One-shot actions fire on the rising edge (lab useSkillHotkeys pattern).
  // To coexist with keyboard input the pad only WRITES movement/sprint while the
  // stick (or sprint button) is engaged, and clears those booleans once on release
  // — it never zeroes them every frame, so holding WASD with a pad plugged in is
  // unaffected. Capture/bind mode and an idle/absent pad are skipped.
  useEffect(() => {
    if (typeof navigator === "undefined" || !navigator.getGamepads) return;
    const DEAD = 0.25; // stick deadzone
    const SPRINT_AT = 0.92; // left-stick magnitude that latches sprint
    const LOOK_YAW = 2.6; // rad/s at full right-stick X
    const LOOK_PITCH = 6; // height-units/s at full right-stick Y
    const TRIGGER = 0.5; // analog button/trigger "pressed" threshold

    let raf = 0;
    let last = performance.now();
    let prev: boolean[] = [];
    let padMoveActive = false; // pad currently owns the movement booleans
    let padSprintLatched = false; // L3 was down last frame (for toggle edge)
    let stickSprintPrev = false;

    const dodgeDirFromStick = (x: number, y: number): DodgeDir => {
      if (Math.hypot(x, y) < DEAD) return "b";
      if (Math.abs(y) >= Math.abs(x)) return y < 0 ? "f" : "b";
      return x < 0 ? "l" : "r";
    };
    const fireSkillSlot = (numSlot: number) => {
      const skill = skillsRef.current[numSlot];
      const strike = resolveSkillClip(numSlot, skill?.baked);
      const rel = skill?.cast?.windup ?? strike;
      if (rel)
        requestSkill(
          rel,
          true,
          skill?.id ?? null,
          resolveSkillBlend(numSlot, skill?.id, skill?.animKey),
          skill?.cast?.extend ?? 1,
          skill?.cast?.follow ?? null,
        );
    };

    const poll = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const gp = Array.from(navigator.getGamepads()).find((p) => p) ?? null;
      const cap = captureRef.current;
      if (!gp || (cap && cap.isArmed())) {
        // No pad (or binding) — release any pad-owned input and reset edges so a
        // (re)connect starts clean and the keyboard regains full control.
        if (padMoveActive) {
          moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = false;
          padMoveActive = false;
        }
        padSprintLatched = false;
        stickSprintPrev = false;
        prev = [];
        raf = requestAnimationFrame(poll);
        return;
      }

      const ax = gp.axes;
      const lx = ax[0] ?? 0;
      const ly = ax[1] ?? 0;
      const rx = ax[2] ?? 0;
      const ry = ax[3] ?? 0;
      const mag = Math.hypot(lx, ly);

      // Left stick -> movement (camera-relative basis handled downstream, as WASD).
      if (mag > DEAD) {
        moveInput.left = lx < -DEAD;
        moveInput.right = lx > DEAD;
        moveInput.fwd = ly < -DEAD;
        moveInput.back = ly > DEAD;
        padMoveActive = true;
      } else if (padMoveActive) {
        moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = false;
        padMoveActive = false;
      }

      const btn = (i: number): boolean => {
        const b = gp.buttons[i];
        return !!b && (b.pressed || b.value > TRIGGER);
      };
      const edge = (i: number, pressed: boolean): boolean => {
        const rising = pressed && !prev[i];
        prev[i] = pressed;
        return rising;
      };

      // Sprint toggle: L3 (button 10) rising edge, or full-stick push rising edge.
      const l3 = btn(10);
      const stickSprint = mag > SPRINT_AT;
      if (l3 && !padSprintLatched) moveInput.sprint = !moveInput.sprint;
      padSprintLatched = l3;
      if (stickSprint && !stickSprintPrev) moveInput.sprint = !moveInput.sprint;
      stickSprintPrev = stickSprint;

      // Crouch toggle: D-pad down (button 13) rising edge.
      if (edge(13, btn(13))) moveInput.crouch = !moveInput.crouch;

      // Right stick -> camera orbit/height (same offsets the mouse-look writes).
      if (Math.abs(rx) > DEAD) camState.yaw -= rx * LOOK_YAW * dt;
      if (Math.abs(ry) > DEAD) camState.height -= ry * LOOK_PITCH * dt;

      // One-shot actions on the rising edge (standard-mapping button indices).
      if (edge(0, btn(0))) requestJump(); // A / cross
      if (edge(1, btn(1))) requestDodge(dodgeDirFromStick(lx, ly)); // B / circle
      if (edge(2, btn(2))) requestAttack(); // X / square
      if (edge(3, btn(3))) clearPreview(); // Y / triangle -> stop preview
      if (edge(4, btn(4))) requestForceBlast("push"); // LB
      // RB = uppercut knock-up (matches attack_heavy default pad binding).
      if (edge(5, btn(5))) requestHeavyAttack(); // RB
      const ltDown = btn(6);
      if (ltDown && !ltWasDown) {
        onBlockKeyDown(padBlockSession, performance.now());
        if (padBlockTimer) clearTimeout(padBlockTimer);
        padBlockTimer = setTimeout(() => {
          if (padBlockSession.down && !padBlockSession.holdActivated) {
            markBlockHoldActivated(padBlockSession);
            setBlockHold(true);
          }
        }, BLOCK_HOLD_MIN_MS);
      } else if (!ltDown && ltWasDown) {
        if (padBlockTimer) clearTimeout(padBlockTimer);
        const release = onBlockKeyUp(padBlockSession, performance.now());
        if (release === "parry") fireParryFromLoadout();
        if (release === "block_release") setBlockHold(false);
      }
      ltWasDown = ltDown;
      if (edge(5, btn(5))) requestForceBlast("pull"); // RB
      setBlockHold(btn(6)); // LT — hold block / aim (shared `block` action)
      if (edge(7, btn(7))) fireSkillSlot(1); // RT

      raf = requestAnimationFrame(poll);
    };

    raf = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(raf);
      if (padMoveActive) {
        moveInput.fwd = moveInput.back = moveInput.left = moveInput.right = false;
      }
      padSprintLatched = false;
    };
  }, []);
}
