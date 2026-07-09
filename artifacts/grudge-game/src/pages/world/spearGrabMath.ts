// ── Spear grab-throw phases (Scorpion / Smash Bros Link grab) ─────────────────
//
// Pure timing + trajectory helpers. Runtime: cast projectile → hook target →
// stun + pull → over-shoulder short arc throw to ground.

export type SpearGrabPhase = "idle" | "cast" | "fly" | "pull" | "throw" | "done";

/** Phase windows (seconds) aligned to the ~4.3s wall_grab clip. */
export const SPEAR_GRAB_TIMING = {
  /** Windup before the line leaves the hand. */
  cast: 0.28,
  /** Max projectile flight time if nothing is hit. */
  flyMax: 0.45,
  /** Pull foe to the user while stunned. */
  pull: 0.75,
  /** Over-shoulder arc into the ground. */
  throw: 0.85,
  /** Total stun window so AI stays locked through pull+throw. */
  stun: 2.4,
} as const;

export const SPEAR_GRAB_RANGE = 9.5;
export const SPEAR_GRAB_SPEED = 28; // m/s projectile
export const SPEAR_GRAB_HIT_RADIUS = 0.85;
export const SPEAR_PULL_NEAR = 1.15; // stop pull when this close

export interface SpearGrabTimingState {
  phase: SpearGrabPhase;
  /** Time spent in the current phase. */
  phaseT: number;
  /** Total age of the grab attempt. */
  age: number;
}

export function createSpearGrabTiming(): SpearGrabTimingState {
  return { phase: "idle", phaseT: 0, age: 0 };
}

export function beginSpearGrabCast(state: SpearGrabTimingState): void {
  state.phase = "cast";
  state.phaseT = 0;
  state.age = 0;
}

/**
 * Advance phase machine. Returns true when the whole sequence is finished.
 * Callers handle fly→pull when the projectile hits, and pull→throw when close.
 */
export function tickSpearGrabTiming(
  state: SpearGrabTimingState,
  delta: number,
  opts: { hooked: boolean; pullClose: boolean },
): boolean {
  if (state.phase === "idle" || state.phase === "done") return state.phase === "done";
  state.phaseT += delta;
  state.age += delta;

  if (state.phase === "cast" && state.phaseT >= SPEAR_GRAB_TIMING.cast) {
    state.phase = "fly";
    state.phaseT = 0;
  } else if (state.phase === "fly") {
    if (opts.hooked) {
      state.phase = "pull";
      state.phaseT = 0;
    } else if (state.phaseT >= SPEAR_GRAB_TIMING.flyMax) {
      state.phase = "done";
      state.phaseT = 0;
    }
  } else if (state.phase === "pull") {
    if (opts.pullClose || state.phaseT >= SPEAR_GRAB_TIMING.pull) {
      state.phase = "throw";
      state.phaseT = 0;
    }
  } else if (state.phase === "throw" && state.phaseT >= SPEAR_GRAB_TIMING.throw) {
    state.phase = "done";
    state.phaseT = 0;
  }
  return state.phase === "done";
}

/** Projectile position along a ray after `t` seconds of flight. */
export function spearProjectilePos(
  ox: number,
  oy: number,
  oz: number,
  dx: number,
  dy: number,
  dz: number,
  t: number,
): { x: number; y: number; z: number } {
  const len = Math.hypot(dx, dy, dz) || 1;
  const s = SPEAR_GRAB_SPEED * t;
  return {
    x: ox + (dx / len) * s,
    y: oy + (dy / len) * s,
    z: oz + (dz / len) * s,
  };
}

/** Pull velocity toward the player (m/s components). */
export function spearPullVelocity(
  tx: number,
  ty: number,
  tz: number,
  px: number,
  py: number,
  pz: number,
  speed = 9,
): { x: number; y: number; z: number } {
  const dx = px - tx;
  const dy = py + 0.35 - ty;
  const dz = pz - tz;
  const dist = Math.hypot(dx, dy, dz) || 1;
  return { x: (dx / dist) * speed, y: (dy / dist) * speed * 0.55, z: (dz / dist) * speed };
}

/**
 * Short over-shoulder throw arc. `u` in 0..1 through the throw phase.
 * Landing is ~2.2m in front of the player (forward = face dir).
 */
export function spearThrowArc(
  px: number,
  py: number,
  pz: number,
  faceYaw: number,
  u: number,
  peakH = 1.65,
  landDist = 2.35,
): { x: number; y: number; z: number } {
  const t = Math.max(0, Math.min(1, u));
  // Start slightly behind/over shoulder, end in front on the ground.
  const startBack = -0.35;
  const along = startBack + (landDist - startBack) * t;
  const fx = Math.sin(faceYaw);
  const fz = Math.cos(faceYaw);
  // Parabola peak mid-arc.
  const height = py + 0.9 + peakH * 4 * t * (1 - t);
  return {
    x: px + fx * along,
    y: height,
    z: pz + fz * along,
  };
}

/** True if projectile is close enough to a target capsule center. */
export function spearHitTest(
  proj: { x: number; y: number; z: number },
  target: { x: number; y: number; z: number },
  radius = SPEAR_GRAB_HIT_RADIUS,
): boolean {
  const dx = proj.x - target.x;
  const dy = proj.y - (target.y + 0.7);
  const dz = proj.z - target.z;
  return Math.hypot(dx, dy, dz) <= radius;
}
