// Pure, framework-free math for the third-person controller. Kept separate from
// the React/three scene so it can be reasoned about (and unit-tested) without a
// GPU. No imports — operates on plain numbers.

import type { LocoDir, LocoSpeed } from "@workspace/character-kit";

// Classify a planar movement vector, expressed in the CHARACTER's local frame
// (lx = strafe right+, lz = forward+), into one of 8 locomotion directions.
// `lx`/`lz` are expected roughly in [-1, 1]; only their direction matters.
export function classifyDir(lx: number, lz: number): LocoDir {
  // angle measured from +Z (forward), positive toward +X (right).
  const ang = Math.atan2(lx, lz); // -PI..PI
  const deg = (ang * 180) / Math.PI;
  // 8 sectors of 45°, centered on each cardinal/diagonal.
  if (deg >= -22.5 && deg < 22.5) return "forward";
  if (deg >= 22.5 && deg < 67.5) return "forward-right";
  if (deg >= 67.5 && deg < 112.5) return "right";
  if (deg >= 112.5 && deg < 157.5) return "backward-right";
  if (deg >= 157.5 || deg < -157.5) return "backward";
  if (deg >= -157.5 && deg < -112.5) return "backward-left";
  if (deg >= -112.5 && deg < -67.5) return "left";
  return "forward-left"; // -67.5 .. -22.5
}

// Map a normalized planar speed (0..1, where 1 = full stick / key) plus the
// sprint modifier to a locomotion speed tier. Below the walk threshold the
// caller should treat the character as idle.
export function speedTier(speed01: number, sprint: boolean): LocoSpeed | "idle" {
  if (speed01 < 0.05) return "idle";
  if (sprint) return "sprint";
  if (speed01 < 0.6) return "walk";
  return "run";
}

// Shortest signed angle delta from `a` to `b`, both in radians, result in -PI..PI.
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Frame-rate-independent exponential damping toward a target. `lambda` is the
// decay rate (higher = snappier). Returns the new current value.
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return target + (current - target) * Math.exp(-lambda * dt);
}

// Rotate a local (right, forward) input vector by a yaw (radians, around +Y) into
// a world (x, z) direction. yaw=0 means forward → +Z. Generic rotation primitive.
export function yawToWorld(
  right: number,
  forward: number,
  yaw: number,
): { x: number; z: number } {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  // forward axis (local +Z) rotated by yaw, plus right axis (local +X).
  const x = forward * sin + right * cos;
  const z = forward * cos - right * sin;
  return { x, z };
}

// Camera-relative planar move direction, reasoned from the USER'S SCREEN vantage
// (the only frame that matters for "A/D feel"). The third-person follow camera
// orbits on the -(sin,cos) side of the player, so it looks INTO the screen along
// +(sin,cos): pushing forward (W) moves AWAY from the camera, and screen-right (D)
// is the (-cos, sin) axis. This is the arpg counterpart of the /world animator's
// strafe basis. Returns the (un-normalized) world (x, z) for local (right=D+,
// forward=W+) input at camera `yaw`. At yaw 0: W → (0,+Z), D → (-X) = screen-right.
export function moveDir(
  right: number,
  forward: number,
  yaw: number,
): { x: number; z: number } {
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  // forward (W) = (s, c) into screen; right (D) = (-c, s) screen-right.
  const x = forward * s - right * c;
  const z = forward * c + right * s;
  return { x, z };
}

// ── Double-tap detection (for directional dodges) ─────────────────────────────
// Pure mirror of the /world animator's inputMath.registerTap (leaf artifacts
// can't import each other). `dir` is the signed strafe direction (-1 = left/A,
// +1 = right/D). A same-direction second tap inside `windowMs` returns true and
// RESETS, so a third quick tap starts a fresh single. A direction change or a tap
// outside the window also resets to a fresh single. Wall-clock timestamps (ms)
// are owned by the caller so this stays DOM/React-free and headlessly testable.
export interface TapState {
  lastDir: number; // -1 | 0 | 1 (0 = none)
  lastTime: number;
}

export function createTapState(): TapState {
  return { lastDir: 0, lastTime: -Infinity };
}

export function registerTap(
  state: TapState,
  dir: -1 | 1,
  now: number,
  windowMs: number,
): boolean {
  const isDouble = state.lastDir === dir && now - state.lastTime <= windowMs;
  if (isDouble) {
    state.lastDir = 0;
    state.lastTime = -Infinity;
    return true;
  }
  state.lastDir = dir;
  state.lastTime = now;
  return false;
}
