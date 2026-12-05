/**
 * Stride-matched locomotion playback.
 *
 * Each baked loco clip was authored for its own ground speed. Playing every run
 * clip at timeScale 1 while the character moves at the game's speed makes feet
 * skate (pack runs authored at ~1.8–2.7 m/s driven at 3.4 m/s) or churn. These
 * natural speeds were measured 2026-12-05 on the live Toon RTS Bip001 skeleton
 * normalized to 1.8 m (forward foot swing × 2 steps / cycle), so
 * timeScale = groundSpeed / naturalSpeed puts the feet in step with the ground.
 */
export const LOCO_NATURAL_SPEED: Readonly<Record<string, number>> = Object.freeze({
  "locomotion/walking": 1.52,
  "mixamo/locomotion/running": 3.92,
  "magic/standing-walk-forward": 1.42,
  "magic/standing-run-forward": 2.25,
  "longbow/walk-forward": 1.02,
  "longbow/run-forward": 2.17,
  "longbow/standing walk forward": 1.02,
  "longbow/standing run forward": 2.17,
  "pistol/pistol walk": 1.88,
  "pistol/pistol run": 2.61,
  "rifle/walk forward": 1.89,
  "rifle/run forward": 2.73,
  "sword/great sword walk": 1.14,
  "sword/great sword run": 1.81,
  "uploads/locomotion/walking_backwards": 1.07,
  "uploads/locomotion/run_backwards": 1.4,
  "locomotion/left strafe walking": 1.61,
  "locomotion/right strafe walking": 1.61,
  "locomotion/left strafe": 2.68,
  "locomotion/right strafe": 2.68,
});

/** Read the baked path a clip was loaded from (set by loadBakedClip). */
export function bakedRelOf(clip: { userData?: Record<string, unknown> } | null | undefined): string | null {
  const rel = clip?.userData?.bakedRel;
  return typeof rel === "string" ? rel : null;
}

/**
 * timeScale that matches a clip's stride to `groundSpeed` (m/s), clamped so a
 * badly mismatched clip never plays in slow motion or as a blur. Returns null
 * for clips without a measured speed (leave their timeScale alone).
 */
export function strideTimeScale(
  rel: string | null | undefined,
  groundSpeed: number,
  opts: { min?: number; max?: number } = {},
): number | null {
  if (!rel || !(groundSpeed > 0)) return null;
  const natural = LOCO_NATURAL_SPEED[rel.replace(/^\/+|\.json$/g, "").replace(/^anims\/baked\//, "")];
  if (!natural) return null;
  const { min = 0.6, max = 2.2 } = opts;
  return Math.min(max, Math.max(min, groundSpeed / natural));
}
