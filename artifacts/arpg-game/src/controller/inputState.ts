// Third-person controller input — framework-free singletons mutated by DOM/gamepad
// listeners and read once per frame by the scene. Mirrors the grudge-game /world
// pattern (one source of state for keys, mouse-look, and gamepad).

import { createTapState, registerTap } from "./tpsMath";
import { isFirearmKind, WEAPONS } from "@workspace/character-kit";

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
}

export interface CameraState {
  yaw: number; // radians, around +Y
  pitch: number; // radians, clamped
  distance: number;
}

export interface WeaponWheelState {
  open: boolean;
  hoverIndex: number | null;
}

/** Firearms shown on the hold-F radial wheel (no throwables). */
export const WHEEL_WEAPONS = WEAPONS.filter((w) => isFirearmKind(w.kind));

export const input: InputState = {
  forward: 0,
  right: 0,
  sprint: false,
  crouch: false,
  aim: false,
  jumpQueued: false,
  pistol: false,
  meleeQueued: false,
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
};

export const camera: CameraState = {
  yaw: Math.PI, // start looking at the character's front
  pitch: 0.25,
  distance: 4.5,
};

export const weaponWheel: WeaponWheelState = {
  open: false,
  hoverIndex: null,
};

const PITCH_MIN = -0.4;
const PITCH_MAX = 1.1;
const LOOK_SENSITIVITY = 0.0025;
const WHEEL_SENSITIVITY = 0.0015;
const MAX_LOOK_DELTA = 120;
const LOCK_REQUEST_COOLDOWN_MS = 1100;
const DOUBLE_TAP_MS = 280;
const F_HOLD_MS = 180;
const F_TAP_MS = 220;

const keys = new Set<string>();
const rollTap = createTapState();

const wheelListeners = new Set<() => void>();
let fDownAt = 0;
let fWheelOpened = false;

function emitWheel(): void {
  for (const l of wheelListeners) l();
}

export function subscribeWeaponWheel(listener: () => void): () => void {
  wheelListeners.add(listener);
  return () => wheelListeners.delete(listener);
}

export function getWeaponWheel(): WeaponWheelState {
  return weaponWheel;
}

function openWeaponWheel(): void {
  if (weaponWheel.open) return;
  weaponWheel.open = true;
  weaponWheel.hoverIndex = null;
  fWheelOpened = true;
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
  emitWheel();
}

function closeWeaponWheel(select = false): void {
  if (!weaponWheel.open) return;
  const idx = weaponWheel.hoverIndex;
  weaponWheel.open = false;
  weaponWheel.hoverIndex = null;
  emitWheel();
  if (select && idx !== null && idx >= 0 && idx < WHEEL_WEAPONS.length) {
    wheelSelectListeners.forEach((fn) => fn(WHEEL_WEAPONS[idx].id));
  }
}

const wheelSelectListeners = new Set<(weaponId: string) => void>();

export function onWeaponWheelSelect(fn: (weaponId: string) => void): () => void {
  wheelSelectListeners.add(fn);
  return () => wheelSelectListeners.delete(fn);
}

/** Map screen mouse position to a wheel segment index (null = center dead zone). */
export function weaponWheelHoverFromMouse(clientX: number, clientY: number): number | null {
  const n = WHEEL_WEAPONS.length;
  if (n === 0) return null;
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const dx = clientX - cx;
  const dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist < 48) return null;
  let ang = Math.atan2(dy, dx) + Math.PI / 2;
  if (ang < 0) ang += Math.PI * 2;
  return Math.floor((ang / (Math.PI * 2)) * n) % n;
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
  input.sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
  input.crouch = keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyC");
}

let pointerLocked = false;
let skipNextLookEvent = false;
let lastLockExitAt = -Infinity;

export function resetInput(): void {
  keys.clear();
  input.forward = 0;
  input.right = 0;
  input.sprint = false;
  input.crouch = false;
  input.aim = false;
  input.jumpQueued = false;
  input.meleeQueued = false;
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
  rollTap.lastDir = 0;
  rollTap.lastTime = -Infinity;
  closeWeaponWheel(false);
  fDownAt = 0;
  fWheelOpened = false;
}

export function attachInput(el: HTMLElement): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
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
      if (weaponWheel.open || fWheelOpened) {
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

  const onMouseDown = (e: MouseEvent) => {
    if (weaponWheel.open) return;
    if (e.button === 2) input.aim = true;
    if (e.button === 0) {
      input.fireDown = true;
      input.meleeQueued = true;
    }
    if (
      el.requestPointerLock &&
      document.pointerLockElement !== el &&
      performance.now() - lastLockExitAt > LOCK_REQUEST_COOLDOWN_MS
    ) {
      const maybePromise = el.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(() => {
          /* lock denied */
        });
      }
    }
  };

  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) input.aim = false;
    if (e.button === 0) input.fireDown = false;
  };

  const onContextMenu = (e: MouseEvent) => e.preventDefault();

  const onMouseMove = (e: MouseEvent) => {
    if (weaponWheel.open) {
      const idx = weaponWheelHoverFromMouse(e.clientX, e.clientY);
      if (idx !== weaponWheel.hoverIndex) {
        weaponWheel.hoverIndex = idx;
        emitWheel();
      }
      return;
    }
    if (!pointerLocked) return;
    if (skipNextLookEvent) {
      skipNextLookEvent = false;
      return;
    }
    const dx = Math.max(-MAX_LOOK_DELTA, Math.min(MAX_LOOK_DELTA, e.movementX));
    const dy = Math.max(-MAX_LOOK_DELTA, Math.min(MAX_LOOK_DELTA, e.movementY));
    camera.yaw -= dx * LOOK_SENSITIVITY;
    camera.pitch = Math.min(
      PITCH_MAX,
      Math.max(PITCH_MIN, camera.pitch + dy * LOOK_SENSITIVITY),
    );
  };

  const onWheel = (e: WheelEvent) => {
    camera.distance = Math.min(9, Math.max(2.2, camera.distance + e.deltaY * WHEEL_SENSITIVITY));
    e.preventDefault();
  };

  const onPointerLockChange = () => {
    const nowLocked = document.pointerLockElement === el;
    if (nowLocked && !pointerLocked) skipNextLookEvent = true;
    if (!nowLocked && pointerLocked) lastLockExitAt = performance.now();
    pointerLocked = nowLocked;
    if (!pointerLocked && !weaponWheel.open) input.aim = false;
  };

  const onPointerLockError = () => {
    lastLockExitAt = performance.now();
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
  document.addEventListener("pointerlockchange", onPointerLockChange);
  document.addEventListener("pointerlockerror", onPointerLockError);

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
    document.removeEventListener("pointerlockchange", onPointerLockChange);
    document.removeEventListener("pointerlockerror", onPointerLockError);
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
  input.sprint = input.sprint || btn(10);
  if (btn(0)) input.jumpQueued = true;
  input.aim = input.aim || btn(6);
  input.fireDown = input.fireDown || btn(7);
  if (btn(2)) input.reloadQueued = true;
  input.crouch = input.crouch || btn(1);
}