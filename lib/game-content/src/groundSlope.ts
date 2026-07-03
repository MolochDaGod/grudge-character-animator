/** Ground slope helpers for foot IK and stair gait. */

export function gradientsFromSamples(
  centerY: number,
  aheadY: number,
  leftY: number,
  rightY: number,
  dist: number,
): { forward: number; lateral: number } {
  const inv = dist > 0 ? 1 / dist : 0;
  return {
    forward: (aheadY - centerY) * inv,
    lateral: (leftY - rightY) * 0.5 * inv,
  };
}

export function projectOntoGround(
  dx: number,
  dz: number,
  nx: number,
  ny: number,
  nz: number,
): { x: number; z: number } {
  if (Math.abs(ny) < 0.01) return { x: dx, z: dz };
  const dot = dx * nx + dz * nz;
  const scale = dot / ny;
  return { x: dx - nx * scale, z: dz - nz * scale };
}

export function slopeSpeedMult(forwardGradient: number): number {
  const g = Math.max(-0.35, Math.min(0.35, forwardGradient));
  return 1 - g * 0.35;
}

export function slopeBodyTilt(
  forwardGradient: number,
  lateralGradient: number,
): { pitch: number; roll: number } {
  return {
    pitch: Math.atan2(forwardGradient, 1) * 0.35,
    roll: lateralGradient * 0.15,
  };
}