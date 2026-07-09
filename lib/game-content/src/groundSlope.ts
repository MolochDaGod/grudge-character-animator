// ── Ground slope helpers (shared movement + VFX alignment) ───────────────────

/** Rise per meter traveled along a horizontal direction (positive = uphill). */
export function slopeGradient(
  originY: number,
  aheadY: number,
  sampleDist: number,
): number {
  if (sampleDist < 0.01) return 0;
  return (aheadY - originY) / sampleDist;
}

/** Degrees from horizontal for a surface normal (0 = flat, 90 = vertical). */
export function slopeAngleDeg(normalY: number): number {
  const ny = Math.max(-1, Math.min(1, normalY));
  return (Math.acos(ny) * 180) / Math.PI;
}

/**
 * Speed multiplier when moving into a slope: slows uphill, slight boost downhill.
 * `gradient` is rise/run along the travel direction.
 */
export function slopeSpeedMult(gradient: number): number {
  if (gradient > 0.02) return Math.max(0.55, 1 - gradient * 1.8);
  if (gradient < -0.02) return Math.min(1.2, 1 - gradient * 0.35);
  return 1;
}

/** Project a horizontal intent vector onto the ground tangent plane. */
export function projectOntoGround(
  dx: number,
  dz: number,
  nx: number,
  ny: number,
  nz: number,
): { x: number; z: number } {
  const dot = dx * nx + dz * nz;
  return {
    x: dx - nx * dot,
    z: dz - nz * dot,
  };
}

/** Forward + lateral rise/run from four height samples around the feet. */
export function gradientsFromSamples(
  curY: number,
  aheadY: number,
  leftY: number,
  rightY: number,
  sampleDist: number,
): { forward: number; lateral: number } {
  const d = Math.max(0.01, sampleDist);
  return {
    forward: slopeGradient(curY, aheadY, d),
    lateral: slopeGradient(leftY, rightY, d * 2),
  };
}

/** Clamp body pitch/roll (radians) derived from surface gradients. */
export function slopeBodyTilt(
  forwardGradient: number,
  lateralGradient: number,
  maxRad = 0.38,
): { pitch: number; roll: number } {
  return {
    pitch: Math.max(-maxRad, Math.min(maxRad, -forwardGradient * 0.9)),
    roll: Math.max(-maxRad, Math.min(maxRad, lateralGradient * 0.55)),
  };
}

/** Slide a horizontal point along a ground plane defined by center + normal. */
export function slideOnGround(
  x: number,
  z: number,
  centerY: number,
  nx: number,
  ny: number,
  nz: number,
  lift = 0.04,
): number {
  if (Math.abs(ny) < 0.02) return centerY + lift;
  const dy = -(nx * x + nz * z) / ny;
  return centerY + dy + lift;
}