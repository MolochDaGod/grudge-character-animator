// ── Two-bone arm IK math (pure, GPU-free) ────────────────────────────────────
//
// Law-of-cosines helpers used by the BowRig draw-hand IK to pull the draw hand
// onto the bowstring nock during a bow draw/attack. Kept free of THREE / React /
// Node so the arithmetic is type-checked and reusable; the on-screen result is
// GPU-only verifiable (the agent can't eyeball WebGL), so the BowRig layers a
// persisted tuner + debug gizmo on top and the bend angles are auto-derived from
// live bone lengths — never hardcoded.
//
// Mirrors the /world foot-IK math (grudge-game footIkMath.ts) — the lab can't
// import the grudge-game artifact, so the shared two-bone solve is duplicated.

/**
 * Interior angle (radians, 0..π) opposite side `c` in a triangle whose other two
 * sides are `a` and `b`. Inputs are clamped so floating-point drift or a
 * degenerate triangle can never produce a NaN from `acos`.
 */
export function lawOfCosinesAngle(a: number, b: number, c: number): number {
  if (a <= 0 || b <= 0) return 0;
  const cos = (a * a + b * b - c * c) / (2 * a * b);
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

/**
 * Clamp a desired shoulder→hand reach into a two-bone arm's mechanical range:
 * never shorter than the folded minimum (|bone1−bone2|) nor longer than fully
 * straight (bone1+bone2), both held `margin` inside so the elbow never locks
 * dead-straight or fully collapses.
 */
export function clampReach(
  dist: number,
  bone1: number,
  bone2: number,
  margin: number,
): number {
  const min = Math.abs(bone1 - bone2) + margin;
  const max = bone1 + bone2 - margin;
  if (max <= min) return min;
  return Math.max(min, Math.min(max, dist));
}

/**
 * Analytic two-bone solve. Given the upper-arm / forearm lengths and a desired
 * (already reach-clamped) shoulder→hand distance, return the interior angles:
 *  • `root` — the angle at the shoulder between the upper arm and the shoulder→hand line.
 *  • `elbow` — the interior angle at the elbow (π ⇒ straight, smaller ⇒ more bent).
 * The caller rotates the forearm to match `elbow`, then aims the whole arm so the
 * hand lands on the target.
 */
export function solveTwoBoneAngles(
  bone1: number,
  bone2: number,
  dist: number,
): { root: number; elbow: number } {
  return {
    root: lawOfCosinesAngle(bone1, dist, bone2),
    elbow: lawOfCosinesAngle(bone1, bone2, dist),
  };
}
