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
    if (el.requestPointerLock && document.pointerLockElement !== el) {
      el.requestPointerLock();
    }
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) input.aim = false;
    if (e.button === 0) input.fireDown = false;
  };
  const onContextMenu = (e: MouseEvent) => e.preventDefault();
  const onMouseMove = (e: MouseEvent) => {
    if (!pointerLocked) return;
    // Self-heal: if no button info and not locked-drag, ignore.
    camera.yaw -= e.movementX * LOOK_SENSITIVITY;
    camera.pitch = Math.min(
      PITCH_MAX,
      Math.max(PITCH_MIN, camera.pitch + e.movementY * LOOK_SENSITIVITY),
    );
  };
  const onWheel = (e: WheelEvent) => {
    camera.distance = Math.min(9, Math.max(2.2, camera.distance + e.deltaY * WHEEL_SENSITIVITY));
    e.preventDefault();
  };
  const onPointerLockChange = () => {
    pointerLocked = document.pointerLockElement === el;
    if (!pointerLocked) input.aim = false;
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
