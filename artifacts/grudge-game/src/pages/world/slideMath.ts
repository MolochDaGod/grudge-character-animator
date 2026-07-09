// ── Sprint slide physics (pure, headless-testable) ────────────────────────────
//
// Triggered by sprint + Left Alt. Uses the complete `slide_start` clip held at
// t≈1.0s for the whole slide. Travel speed/duration come from entry speed,
// ground slope (angle), and gravity.

/** Hold the slide clip at this time (seconds) for the entire physics window. */
export const SLIDE_HOLD_TIME = 1.0;

export interface SlideStartInput {
  /** Planar speed when the slide begins (m/s). */
  entrySpeed: number;
  /**
   * Ground forward gradient (+ = uphill along character travel). Typical range
   * about ±0.35 from groundSlope helpers.
   */
  forwardGradient: number;
  /** Gravity magnitude (positive, e.g. 9.81). */
  gravity: number;
  /** Unit XZ direction of the slide. */
  dirX: number;
  dirZ: number;
}

export interface SlideMotion {
  /** Initial planar slide speed (m/s). */
  speed: number;
  /** How long the slide lasts (s). */
  duration: number;
  /** Constant planar deceleration (m/s²) while sliding. */
  decel: number;
  vx: number;
  vz: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Compute initial slide velocity + duration from entry speed, slope, and gravity.
 * Downhill (negative gradient) boosts speed and extends duration; uphill shortens.
 */
export function computeSlideMotion(input: SlideStartInput): SlideMotion | null {
  const len = Math.hypot(input.dirX, input.dirZ);
  if (len < 0.08) return null;
  const ux = input.dirX / len;
  const uz = input.dirZ / len;

  const entry = Math.max(0.5, input.entrySpeed);
  const g = Math.max(1, input.gravity);
  const gNorm = g / 9.81;
  // +uphill slows / shortens; -downhill accelerates / lengthens.
  const slope = clamp(input.forwardGradient, -0.45, 0.45);

  const speed = clamp(entry * (1 - slope * 0.55) * (0.92 + 0.08 * gNorm), 2.2, 12);
  // Base window from entry speed; downhill + high gravity extends the ride.
  const downhill = Math.max(0, -slope);
  const duration = clamp(0.55 + entry * 0.2 + downhill * 1.35 * gNorm, 0.55, 2.6);
  // Friction scales with gravity; downhill reduces effective decel.
  const decel = clamp(g * (0.55 + slope * 0.85), 1.2, 14);

  return {
    speed,
    duration,
    decel,
    vx: ux * speed,
    vz: uz * speed,
  };
}

/**
 * Tick slide velocity: apply constant decel along velocity, return new vx/vz
 * and whether the slide should end (speed too low).
 */
export function tickSlideVelocity(
  vx: number,
  vz: number,
  decel: number,
  delta: number,
  minSpeed = 1.1,
): { vx: number; vz: number; done: boolean; speed: number } {
  const speed = Math.hypot(vx, vz);
  if (speed < minSpeed || delta <= 0) {
    return { vx: 0, vz: 0, done: true, speed: 0 };
  }
  const next = Math.max(0, speed - decel * delta);
  if (next < minSpeed) {
    return { vx: 0, vz: 0, done: true, speed: 0 };
  }
  const s = next / speed;
  return { vx: vx * s, vz: vz * s, done: false, speed: next };
}
