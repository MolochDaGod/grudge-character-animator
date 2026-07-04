// ── Motion math (headless-testable) ───────────────────────────────────────────
//
// Camera-relative direction helpers shared by MotionDash and rootMotionDriver.

/** Unit XZ vector from camera yaw (same convention as GameCharacter move steering). */
export function camForwardXZ(yaw: number): { x: number; z: number } {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

/** Unit XZ vector from body facing yaw (atan2(dx, dz) space). */
export function bodyForwardXZ(faceYaw: number): { x: number; z: number } {
  return { x: Math.sin(faceYaw), z: Math.cos(faceYaw) };
}

/** Smooth ease-out curve 0..1 over normalized time t in [0,1]. */
export function easeOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return 1 - (1 - c) ** 3;
}

/** Remaining influence 1→0 over duration given elapsed seconds. */
export function burstWeight(elapsed: number, duration: number): number {
  if (duration <= 0) return 0;
  return Math.max(0, 1 - elapsed / duration);
}