// ── Attack motion dash (camera-forward lunge) ─────────────────────────────────
//
// Mirrors DangerRoom MotionDash: light attacks add a brief camera-forward burst
// so swings close toward the reticle. Dodge cancels any active dash.

import { burstWeight, camForwardXZ } from "./motionMath";

export interface MotionDashState {
  active: boolean;
  vx: number;
  vz: number;
  elapsed: number;
  duration: number;
  speed: number;
}

export function createMotionDash(): MotionDashState {
  return { active: false, vx: 0, vz: 0, elapsed: 0, duration: 0, speed: 0 };
}

/** Begin a camera-forward lunge burst. */
export function beginMotionDash(
  state: MotionDashState,
  camYaw: number,
  speed: number,
  duration = 0.28,
): void {
  const f = camForwardXZ(camYaw);
  state.active = true;
  state.vx = f.x * speed;
  state.vz = f.z * speed;
  state.elapsed = 0;
  state.duration = duration;
  state.speed = speed;
}

export function cancelMotionDash(state: MotionDashState): void {
  state.active = false;
  state.elapsed = 0;
  state.vx = 0;
  state.vz = 0;
}

/**
 * Tick the dash; returns horizontal velocity to merge into linvel, or null when done.
 */
export function tickMotionDash(
  state: MotionDashState,
  delta: number,
): { x: number; z: number } | null {
  if (!state.active) return null;
  state.elapsed += delta;
  const w = burstWeight(state.elapsed, state.duration);
  if (w <= 0) {
    cancelMotionDash(state);
    return null;
  }
  return { x: state.vx * w, z: state.vz * w };
}