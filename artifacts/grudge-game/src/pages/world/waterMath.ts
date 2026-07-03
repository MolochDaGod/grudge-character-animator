// ── Water / swim math (headless-testable) ─────────────────────────────────────
//
// Pure helpers for the /world swim pass: volume containment, submerged depth,
// buoyancy lift, and horizontal swim velocity. GameCharacter feeds live body
// position/velocity; the headless harness asserts the numbers without WebGL.

export const WATER = {
  /** Horizontal swim speed (m/s) — slower than ground run. */
  SWIM_SPEED: 2.0,
  /** Upward bias (m/s) applied while submerged to float toward the surface. */
  BUOYANCY: 3.2,
  /** Chest-height offset from capsule centre used as the swim sample point. */
  SAMPLE_OFFSET_Y: 0.35,
} as const;

export interface Aabb {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export function aabbContains(x: number, y: number, z: number, v: Aabb): boolean {
  return (
    x >= v.minX &&
    x <= v.maxX &&
    y >= v.minY &&
    y <= v.maxY &&
    z >= v.minZ &&
    z <= v.maxZ
  );
}

/** True when the sample point lies inside any registered water volume. */
export function isInWaterVolume(
  x: number,
  y: number,
  z: number,
  volumes: readonly Aabb[],
): boolean {
  for (const v of volumes) {
    if (aabbContains(x, y, z, v)) return true;
  }
  return false;
}

/**
 * Submerged when inside a volume AND the sample point is below the volume's
 * surface (maxY). Returns 0 on the surface, positive depth underwater.
 */
export function submergedDepth(y: number, surfaceY: number): number {
  return Math.max(0, surfaceY - y);
}

/**
 * Swim horizontal velocity: same camera-relative steering as ground locomotion
 * but capped at `swimSpeed`. Vertical component adds buoyancy when submerged.
 */
export function swimVelocity(
  dx: number,
  dz: number,
  swimSpeed: number,
  linY: number,
  submerged: number,
  buoyancy: number,
): { x: number; y: number; z: number } {
  const len = Math.hypot(dx, dz);
  let mx = 0;
  let mz = 0;
  if (len > 1e-6) {
    mx = (dx / len) * swimSpeed;
    mz = (dz / len) * swimSpeed;
  }
  const lift = submerged > 0.05 ? buoyancy : 0;
  return { x: mx, y: Math.max(linY, lift), z: mz };
}