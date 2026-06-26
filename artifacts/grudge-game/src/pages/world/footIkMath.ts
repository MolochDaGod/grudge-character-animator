// ── Foot IK math (headless-testable) ─────────────────────────────────────────
//
// Pure, GPU-free helpers for the /world foot-planting pass: law-of-cosines leg
// solve, reach clamping, pelvis-drop resolution, and frame-rate-independent weight
// damping. They operate on plain numbers (no THREE, no Rapier, no React) so the
// headless harness can assert the *math* without a WebGL context.
//
// footIk.ts is the only runtime caller — it feeds live bone world-positions and
// ray-cast ground heights in and writes the solved rotations back onto the live
// skeleton. The actual on-screen result still needs a real GPU browser; this only
// guards the arithmetic against regressions.

/**
 * Tunable foot-IK constants (sensible seeds; visual result is GPU-only verifiable).
 * Exposed as the default for the persisted `footIkTune` store so the in-world editor
 * can dial them in by eye. Distances are in the character's *world* units (the model
 * is auto-scaled to a ~2-unit bbox, so a foot sits ~0.1 above ground when flat).
 */
export const FOOT_IK = {
  /** Master enable — foot planting on by default; the editor can switch it off. */
  enabled: true,
  /** How far above each foot the grounding ray starts (m). */
  rayUp: 0.6,
  /** How far below the foot the grounding ray reaches (m). */
  rayDown: 1.2,
  /** Max the pelvis may sink so a foot on lower ground can still reach (m). */
  maxPelvisDrop: 0.5,
  /** Ground deltas beyond ±this are ignored (don't snap to a wall/ledge edge) (m). */
  maxStep: 0.55,
  /** Keep the solved hip→foot reach this far short of fully straight (m), avoiding a locked knee. */
  reachMargin: 0.02,
  /** Blend speed (1/s) the IK weight eases in/out at when grounding starts/stops. */
  weightRate: 12,
} as const;

export type FootIkTune = {
  enabled: boolean;
  maxPelvisDrop: number;
  maxStep: number;
  weightRate: number;
};

/** Editor slider bounds for the persisted tunables. */
export const FOOT_IK_BOUNDS = {
  maxPelvisDrop: { min: 0, max: 1.2, step: 0.01 },
  maxStep: { min: 0.1, max: 1.5, step: 0.01 },
  weightRate: { min: 1, max: 30, step: 0.5 },
} as const;

/**
 * Law of cosines: the interior angle (radians, 0..π) opposite side `c` in a triangle
 * with the other two sides `a` and `b`. Inputs are clamped so floating-point drift
 * or a degenerate triangle can never produce a NaN from `acos`.
 */
export function lawOfCosinesAngle(a: number, b: number, c: number): number {
  if (a <= 0 || b <= 0) return 0;
  const cos = (a * a + b * b - c * c) / (2 * a * b);
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

/**
 * Clamp a desired hip→foot reach to a leg's mechanical range: never shorter than the
 * folded minimum (|thigh−calf|) nor longer than fully straight (thigh+calf), both held
 * `margin` inside so the knee never locks dead-straight or fully collapses.
 */
export function clampReach(dist: number, thigh: number, calf: number, margin: number): number {
  const min = Math.abs(thigh - calf) + margin;
  const max = thigh + calf - margin;
  if (max <= min) return min;
  return Math.max(min, Math.min(max, dist));
}

/**
 * Analytic two-bone leg solve. Given the thigh/calf lengths and a desired (already
 * reach-clamped) hip→foot distance, return the interior angles:
 *  • `hip`  — the angle at the hip between the thigh and the hip→foot line.
 *  • `knee` — the interior angle at the knee (π ⇒ straight, smaller ⇒ more bent).
 * The caller rotates the calf to match `knee`, then aims the thigh so the foot lands.
 */
export function solveTwoBoneAngles(
  thigh: number,
  calf: number,
  dist: number,
): { hip: number; knee: number } {
  return {
    hip: lawOfCosinesAngle(thigh, dist, calf),
    knee: lawOfCosinesAngle(thigh, calf, dist),
  };
}

/**
 * Resolve the pelvis vertical offset (≤ 0, world units) from each foot's required
 * vertical move (`targetY − footY`; positive ⇒ the foot must rise, negative ⇒ sink).
 * The pelvis sinks by the most-negative delta so the lowest-grounded foot can reach,
 * clamped to `maxDrop`. When every foot needs to rise (a step up) the pelvis stays put
 * and the legs simply bend.
 */
export function pelvisDrop(deltas: number[], maxDrop: number): number {
  if (deltas.length === 0) return 0;
  let minDelta = 0;
  for (const d of deltas) if (d < minDelta) minDelta = d;
  return Math.max(-maxDrop, minDelta);
}

/**
 * Frame-rate-independent exponential approach of `current` toward `target` at `rate`
 * (1/s). Used to ease the global IK weight in/out so feet don't pop when grounding
 * starts or stops.
 */
export function dampWeight(current: number, target: number, rate: number, dt: number): number {
  if (dt <= 0) return current;
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}
