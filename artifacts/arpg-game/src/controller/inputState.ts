// Third-person controller input — framework-free singletons mutated by DOM/gamepad
// listeners and read once per frame by the scene. Mirrors the grudge-game /world
// pattern (one source of state for keys, mouse-look, and gamepad).

import { WEAPONS, isFirearmKind } from "@workspace/character-kit";
import { createTapState, registerTap } from "./tpsMath";
import { centerAimPointer, updateAimPointerFromEvent } from "./aimState";
import {
  forceClearCombatCursor,
  isMouseUnlocked,
  toggleMouseUnlock,
} from "./combatCursor";
import { clearTabTarget, getSoftLock, setRawMouse } from "./softLock";
import {
  closeRadialMenu,
  isRadialMenuOpen,
  onRadialContextSelect,
  openWeaponRadialMenu,
} from "../ui/radial";

/** Firearms on the number-key / radial weapon wheel (excludes grenade). */
export const WHEEL_WEAPONS = WEAPONS.filter((w) => isFirearmKind(w.kind));

export interface InputState {
  /** Local move axes from keys/left-stick: +forward, +right. Range ~[-1,1]. */
  forward: number;
  right: number;
  sprint: boolean;
  crouch: boolean;
  aim: boolean;
  /** Edge-triggered jump request; consumer clears it after handling. */
  jumpQueued: boolean;
  pistol: boolean;
  /** Edge-triggered melee slash (LMB with no firearm); consumer clears it. */
  meleeQueued: boolean;
  /** Edge-triggered heavy / melee (middle mouse); consumer clears it. */
  heavyQueued: boolean;
  /** Held primary trigger (LMB) — the rig fires while true if a gun is equipped. */
  fireDown: boolean;
  /** Edge-triggered reload (R); consumer clears it. */
  reloadQueued: boolean;
  /** Edge-triggered grenade throw (G); consumer clears it. */
  throwQueued: boolean;
  /** Edge-triggered dodge roll (double-tap Q/E while aiming); consumer clears it. */
  rollQueued: boolean;
  rollDir: "left" | "right" | null;
  /** Edge-triggered interact (short F tap) — deadlift / context traversal. */
  interactQueued: boolean;
  /** Ability bar (key 1) — lateral dodge, direction from strafe or default right. */
  abilityDodgeQueued: boolean;
  abilityDodgeDir: "left" | "right";
  abilityMeleeQueued: boolean;
  abilityGrenadeQueued: boolean;
  abilityReloadQueued: boolean;
  /** Brief combat focus — rig forces ADS for the duration. */
  abilityFocusQueued: boolean;
  /** Toon mage/worge spell id queued from the ability bar. */
  abilitySpellQueued: "frost" | "storm" | "ember" | "nova" | null;
  /** Edge-triggered tab-target cycle (Tab); consumer clears it. */
  tabTargetQueued: boolean;
}

export interface CameraState {
  yaw: number; // radians, around +Y
  pitch: number; // radians, clamped
  distance: number;
}

export const input: InputState = {
  forward: 0,
  right: 0,
  sprint: false,
  crouch: false,
  aim: false,
  jumpQueued: false,
  pistol: false,
  meleeQueued: false,
  heavyQueued: false,
  fireDown: false,
  reloadQueued: false,
  throwQueued: false,
  rollQueued: false,
  rollDir: null,
  interactQueued: false,
  abilityDodgeQueued: false,
  abilityDodgeDir: "right",
  abilityMeleeQueued: false,
  abilityGrenadeQueued: false,
  abilityReloadQueued: false,
  abilityFocusQueued: false,
  abilitySpellQueued: null,
  tabTargetQueued: false,
};

export const camera: CameraState = {
  yaw: Math.PI, // start looking at the character's front
  pitch: 0.25,
  distance: 4.5,
};

const PITCH_MIN = -0.4;
const PITCH_MAX = 1.1;
const LOOK_SENSITIVITY = 0.0025;
const ADS_LOOK_SENSITIVITY = 0.0028;
const WHEEL_SENSITIVITY = 0.0015;
const MAX_LOOK_DELTA = 120;
const DOUBLE_TAP_MS = 280;
const F_HOLD_MS = 180;
const F_TAP_MS = 220;

const keys = new Set<string>();
const rollTap = createTapState();

const inputListeners = new Set<() => void>();
let fDownAt = 0;
let fWheelOpened = false;

/** Last viewport pointer — radial opens here (demo: hold at cursor). */
export const lastPointer = {
  x: typeof window !== "undefined" ? window.innerWidth / 2 : 0,
  y: typeof window !== "undefined" ? window.innerHeight / 2 : 0,
};

export function getLastPointer(): { x: number; y: number } {
  return lastPointer;
}

function emitInput(): void {
  for (const l of inputListeners) l();
}

export function subscribeInput(listener: () => void): () => void {
  inputListeners.add(listener);
  return () => inputListeners.delete(listener);
}

export function getInputState(): InputState {
  return input;
}

function openWeaponWheel(): void {
  if (isRadialMenuOpen()) return;
  fWheelOpened = true;
  const locked = document.pointerLockElement != null;
  const x = locked ? window.innerWidth / 2 : lastPointer.x;
  const y = locked ? window.innerHeight / 2 : lastPointer.y;
  openWeaponRadialMenu(x, y);
}

function closeWeaponWheel(select = false): void {
  if (!isRadialMenuOpen()) return;
  closeRadialMenu(select);
}

export function onWeaponWheelSelect(fn: (weaponId: string) => void): () => void {
  return onRadialContextSelect("weapons", (_idx, item) => fn(item.id));
}

function recomputeFromKeys(): void {
  let f = 0;
  let r = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
  if (keys.has("KeyE") || keys.has("KeyD") || keys.has("ArrowRight")) r += 1;
  if (keys.has("KeyQ") || keys.has("KeyA") || keys.has("ArrowLeft")) r -= 1;
  input.forward = f;
  input.right = r;
}

let gpPrevL3 = false;
let gpPrevCrouch = false;

export function resetInput(): void {
  if (document.pointerLockElement) document.exitPointerLock?.();
  forceClearCombatCursor();
  keys.clear();
  input.forward = 0;
  input.right = 0;
  input.sprint = false;
  input.crouch = false;
  input.aim = false;
  input.jumpQueued = false;
  input.meleeQueued = false;
  input.heavyQueued = false;
  input.fireDown = false;
  input.reloadQueued = false;
  input.throwQueued = false;
  input.rollQueued = false;
  input.rollDir = null;
  input.interactQueued = false;
  input.abilityDodgeQueued = false;
  input.abilityMeleeQueued = false;
  input.abilityGrenadeQueued = false;
  input.abilityReloadQueued = false;
  input.abilityFocusQueued = false;
  input.abilitySpellQueued = null;
  input.tabTargetQueued = false;
  rollTap.lastDir = 0;
  rollTap.lastTime = -Infinity;
  closeWeaponWheel(false);
  fDownAt = 0;
  fWheelOpened = false;
  gpPrevL3 = false;
  gpPrevCrouch = false;
}

export function attachInput(el: HTMLElement): () => void {
  const rect0 = el.getBoundingClientRect();
  const cx = rect0.left + rect0.width / 2;
  const cy = rect0.top + rect0.height / 2;
  setRawMouse(cx, cy);
  lastPointer.x = cx;
  lastPointer.y = cy;
  updateAimPointerFromEvent(
    { clientX: cx, clientY: cy } as MouseEvent,
    rect0,
  );

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      input.sprint = !input.sprint;
      e.preventDefault();
      return;
    }
    if (e.code === "ControlLeft" || e.code === "ControlRight") {
      input.crouch = !input.crouch;
      e.preventDefault();
      return;
    }
    if (e.code === "Space") {
      input.jumpQueued = true;
      e.preventDefault();
    }
    if (e.code === "KeyP") input.pistol = !input.pistol;
    if (e.code === "KeyG") input.throwQueued = true;
    if (e.code === "KeyF") {
      fDownAt = performance.now();
      fWheelOpened = false;
    }
    if (e.code === "KeyR") input.reloadQueued = true;
    if (e.code === "Backquote") {
      toggleMouseUnlock();
      e.preventDefault();
      return;
    }
    if (e.code === "Tab" && !e.shiftKey) {
      input.tabTargetQueued = true;
      e.preventDefault();
    }
    if (e.code === "Escape") clearTabTarget();
    if (e.code === "KeyQ" || e.code === "KeyA" || e.code === "ArrowLeft") {
      if (registerTap(rollTap, -1, performance.now(), DOUBLE_TAP_MS)) {
        input.rollQueued = true;
        input.rollDir = "left";
      }
    } else if (e.code === "KeyE" || e.code === "KeyD" || e.code === "ArrowRight") {
      if (registerTap(rollTap, 1, performance.now(), DOUBLE_TAP_MS)) {
        input.rollQueued = true;
        input.rollDir = "right";
      }
    }
    keys.add(e.code);
    recomputeFromKeys();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (e.code === "KeyF") {
      const held = performance.now() - fDownAt;
      if (isRadialMenuOpen() || fWheelOpened) {
        closeWeaponWheel(true);
      } else if (held < F_TAP_MS) {
        input.interactQueued = true;
      }
      fDownAt = 0;
      fWheelOpened = false;
    }
    keys.delete(e.code);
    recomputeFromKeys();
  };

  const onBlur = () => resetInput();

  const requestCombatPointerLock = () => {
    if (isMouseUnlocked() || document.pointerLockElement === el) return;
    el.requestPointerLock?.();
  };

  const applyCameraLook = (movementX: number, movementY: number): void => {
    const sens = input.aim ? ADS_LOOK_SENSITIVITY : LOOK_SENSITIVITY;
    const dx = Math.max(-MAX_LOOK_DELTA, Math.min(MAX_LOOK_DELTA, movementX));
    const dy = Math.max(-MAX_LOOK_DELTA, Math.min(MAX_LOOK_DELTA, movementY));
    if (dx === 0 && dy === 0) return;
    camera.yaw -= dx * sens;
    camera.pitch = Math.min(
      PITCH_MAX,
      Math.max(PITCH_MIN, camera.pitch + dy * sens),
    );
  };

  const onMouseDown = (e: MouseEvent) => {
    if (isRadialMenuOpen()) return;
    const rect = el.getBoundingClientRect();
    if (!isMouseUnlocked()) {
      centerAimPointer(rect);
      requestCombatPointerLock();
    }
    if (e.button === 2) {
      input.aim = true;
      emitInput();
      return;
    }
    if (e.button === 1) {
      input.heavyQueued = true;
      input.abilityMeleeQueued = true;
    }
    if (e.button === 0) {
      input.fireDown = true;
      input.meleeQueued = true;
    }
  };

  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) {
      input.aim = false;
      emitInput();
    }
    if (e.button === 0) input.fireDown = false;
  };

  const onContextMenu = (e: MouseEvent) => e.preventDefault();

  const onMouseMove = (e: MouseEvent) => {
    lastPointer.x = e.clientX;
    lastPointer.y = e.clientY;
    const rect = el.getBoundingClientRect();
    setRawMouse(e.clientX, e.clientY);

    if (isRadialMenuOpen()) {
      updateAimPointerFromEvent(e, rect);
      return;
    }

    if (isMouseUnlocked()) return;

    centerAimPointer(rect);

    // Standard TPS: pointer-lock mouse drives orbit yaw/pitch (hip + ADS).
    // Tab hard-lock: CameraRig also assists toward the locked target.
    if (document.pointerLockElement === el) {
      const lock = getSoftLock();
      if (!lock.hardLock) {
        applyCameraLook(e.movementX, e.movementY);
      }
    }
  };

  const onWheel = (e: WheelEvent) => {
    camera.distance = Math.min(9, Math.max(2.2, camera.distance + e.deltaY * WHEEL_SENSITIVITY));
    e.preventDefault();
  };

  let fHoldRaf = 0;
  const pollFHold = () => {
    if (keys.has("KeyF") && fDownAt > 0 && !fWheelOpened) {
      if (performance.now() - fDownAt >= F_HOLD_MS) openWeaponWheel();
    }
    fHoldRaf = requestAnimationFrame(pollFHold);
  };
  fHoldRaf = requestAnimationFrame(pollFHold);

  el.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  el.addEventListener("contextmenu", onContextMenu);
  window.addEventListener("mousemove", onMouseMove);
  el.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", onBlur);
  return () => {
    cancelAnimationFrame(fHoldRaf);
    el.removeEventListener("mousedown", onMouseDown);
    window.removeEventListener("mouseup", onMouseUp);
    el.removeEventListener("contextmenu", onContextMenu);
    window.removeEventListener("mousemove", onMouseMove);
    el.removeEventListener("wheel", onWheel);
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", onBlur);
    resetInput();
  };
}

const DEADZONE = 0.18;

function applyDeadzone(v: number): number {
  return Math.abs(v) < DEADZONE ? 0 : v;
}

export function pollGamepad(dt: number): void {
  const pads = navigator.getGamepads?.();
  if (!pads) return;
  const pad = Array.from(pads).find((p) => p && p.connected);
  if (!pad) return;

  const lx = applyDeadzone(pad.axes[0] ?? 0);
  const ly = applyDeadzone(pad.axes[1] ?? 0);
  if (lx !== 0 || ly !== 0) {
    input.right = lx;
    input.forward = -ly;
  }

  const rx = applyDeadzone(pad.axes[2] ?? 0);
  const ry = applyDeadzone(pad.axes[3] ?? 0);
  camera.yaw -= rx * 2.4 * dt;
  camera.pitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, camera.pitch + ry * 1.8 * dt));

  const btn = (i: number) => Boolean(pad.buttons[i]?.pressed);
  const l3 = btn(10);
  const crouchBtn = btn(13) || btn(1);
  if (l3 && !gpPrevL3) input.sprint = !input.sprint;
  if (crouchBtn && !gpPrevCrouch) input.crouch = !input.crouch;
  gpPrevL3 = l3;
  gpPrevCrouch = crouchBtn;
  if (btn(0)) input.jumpQueued = true;
  input.aim = input.aim || btn(6);
  input.fireDown = input.fireDown || btn(7);
  if (btn(2)) input.reloadQueued = true;
}