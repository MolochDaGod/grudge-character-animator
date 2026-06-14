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
// a world (x, z) direction. yaw=0 means forward → +Z. The follow camera sits
// BEHIND the character looking toward +Z, so the player's screen-right is world
// -X; "right" therefore maps to -X at yaw=0 so D = strafe right on screen.
export function yawToWorld(
  right: number,
  forward: number,
  yaw: number,
): { x: number; z: number } {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  // forward axis (local +Z) rotated by yaw, plus right axis (screen-right = -X).
  const x = forward * sin - right * cos;
  const z = forward * cos + right * sin;
  return { x, z };
}
