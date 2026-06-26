// Third-person controller input — framework-free singletons mutated by DOM/gamepad
// listeners and read once per frame by the scene. Mirrors the grudge-game /world
// pattern (one source of state for keys, mouse-look, and gamepad).

import { createTapState, registerTap } from "./tpsMath";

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
  /** Edge-triggered dodge roll (A/D while aiming); consumer clears it. */
  rollQueued: boolean;
  rollDir: "left" | "right" | null;
  /** Edge-triggered interact (E) — triggers deadlift / context traversal. */
  interactQueued: boolean;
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
  fireDown: false,
  reloadQueued: false,
  throwQueued: false,
  rollQueued: false,
  rollDir: null,
  interactQueued: false,
};

export const camera: CameraState = {
  yaw: Math.PI, // start looking at the character's front
  pitch: 0.25,
  distance: 4.5,
};

const PITCH_MIN = -0.4;
const PITCH_MAX = 1.1;
const LOOK_SENSITIVITY = 0.0025;
const WHEEL_SENSITIVITY = 0.0015;
// Hard cap on a single mousemove delta (px). Browsers can deliver a huge
// accumulated movementX/Y on the first event after pointer lock engages (the jump
// from the cursor to the locked origin), which would spin the camera. Clamp every
// event so look can never fly, and skip the very first post-lock event outright.
const MAX_LOOK_DELTA = 120;
// Browsers throttle requestPointerLock for ~1s after the user exits a lock; calling
// it inside that window rejects ("cannot be acquired immediately after exiting").
// Skip the request during this cooldown so we never spawn a rejecting promise.
const LOCK_REQUEST_COOLDOWN_MS = 1100;
// Same window as the /world animator's directional-dodge double-tap.
const DOUBLE_TAP_MS = 280;

const keys = new Set<string>();
// Tracks A/D taps so a DOUBLE-tap dodges while a single tap strafes (soft-lock).
const rollTap = createTapState();

function recomputeFromKeys(): void {
  let f = 0;
  let r = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) f += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) f -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) r += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) r -= 1;
  input.forward = f;
  input.right = r;
  input.sprint = keys.has("ShiftLeft") || keys.has("ShiftRight");
  input.crouch = keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyC");
}

let pointerLocked = false;
// Set true when lock engages so onMouseMove drops the first (jumped) delta.
let skipNextLookEvent = false;
// Timestamp of the last lock exit; requestPointerLock is skipped during the
// browser's post-exit cooldown so it never rejects.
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
  // Clear the double-tap tracker too, so a tap before a blur/reset can't pair
  // with a tap after it and spuriously fire a dodge.
  rollTap.lastDir = 0;
  rollTap.lastTime = -Infinity;
}

// Attach all listeners to a canvas/dom element + window. Returns a detach fn.
export function attachInput(el: HTMLElement): () => void {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    if (e.code === "Space") {
      input.jumpQueued = true;
      e.preventDefault();
    }
    if (e.code === "KeyP") input.pistol = !input.pistol;
    if (e.code === "KeyG") input.throwQueued = true;
    if (e.code === "KeyE") input.interactQueued = true;
    if (e.code === "KeyR") input.reloadQueued = true;
    // Dodge roll: DOUBLE-TAP A/D to roll left/right. A SINGLE A/D press strafes
    // (the body soft-locks to the camera under RMB/aim, so D slides screen-right).
    // Matches the /world animator: hold to strafe, double-tap to dodge. The roll
    // itself only fires while aiming (gated in HeavyRig), so a double-tap during
    // free running is harmless.
    if (e.code === "KeyA" || e.code === "ArrowLeft") {
      if (registerTap(rollTap, -1, performance.now(), DOUBLE_TAP_MS)) {
        input.rollQueued = true;
        input.rollDir = "left";
      }
    } else if (e.code === "KeyD" || e.code === "ArrowRight") {
      if (registerTap(rollTap, 1, performance.now(), DOUBLE_TAP_MS)) {
        input.rollQueued = true;
        input.rollDir = "right";
      }
    }
    keys.add(e.code);
    recomputeFromKeys();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
    recomputeFromKeys();
  };
  const onBlur = () => resetInput();

  const onMouseDown = (e: MouseEvent) => {
    if (e.button === 2) input.aim = true;
    if (e.button === 0) {
      // LMB: held trigger for firearms; the rig falls back to a melee slash when
      // no gun is equipped (it reads meleeQueued only in that case).
      input.fireDown = true;
      input.meleeQueued = true;
    }
    // Acquire pointer lock for mouse-look. Guarded three ways: skip if already
    // locked, skip during the post-exit cooldown (or the request rejects), and
    // swallow any rejection from the returned promise so it never surfaces as an
    // unhandled-rejection runtime overlay.
    if (
      el.requestPointerLock &&
      document.pointerLockElement !== el &&
      performance.now() - lastLockExitAt > LOCK_REQUEST_COOLDOWN_MS
    ) {
      const maybePromise = el.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === "function") {
        maybePromise.catch(() => {
          /* lock denied (cooldown / user gesture) — ignore, no thrash */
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
    if (!pointerLocked) return; // mouse-look only while locked
    // The first event right after lock engages carries the cursor→origin jump;
    // drop it so the camera doesn't snap/fly on acquire.
    if (skipNextLookEvent) {
      skipNextLookEvent = false;
      return;
    }
    // Clamp each delta so a stray spike can never spin the camera wildly.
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
    if (nowLocked && !pointerLocked) {
      // Lock just engaged — drop the first look event (cursor→origin jump).
      skipNextLookEvent = true;
    }
    if (!nowLocked && pointerLocked) {
      // Lock just exited — start the cooldown so an immediate re-click doesn't
      // throw "cannot be acquired immediately after exiting".
      lastLockExitAt = performance.now();
    }
    pointerLocked = nowLocked;
    if (!pointerLocked) input.aim = false;
  };
  // A failed lock request (e.g. inside the post-exit cooldown) fires this; record
  // the cooldown and swallow it so it never bubbles as an error.
  const onPointerLockError = () => {
    lastLockExitAt = performance.now();
  };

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

// Poll the first connected gamepad and fold its state into the singletons.
// Right stick drives camera look; left stick drives movement.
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
  input.sprint = input.sprint || btn(10); // L3
  if (btn(0)) input.jumpQueued = true; // A / cross
  input.aim = input.aim || btn(6); // LT = aim down sights
  input.fireDown = input.fireDown || btn(7); // RT = fire
  if (btn(2)) input.reloadQueued = true; // X / square = reload
  input.crouch = input.crouch || btn(1); // B / circle
}
