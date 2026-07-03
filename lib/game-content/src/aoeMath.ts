export interface AoeImpulseCfg {
  radius: number;
  impulse: number;
  up: number;
  falloff: boolean;
}

/** Radial knockback on the XZ plane (blast centre Y = cy, body at bx,bz). */
export function aoeImpulse(
  cx: number,
  cy: number,
  bx: number,
  bz: number,
  mass: number,
  cfg: AoeImpulseCfg,
): { x: number; y: number; z: number } | null {
  const cz = 0;
  const r = Math.max(0.5, cfg.radius);
  const dx = bx - cx;
  const dz = bz - cz;
  const dist = Math.hypot(dx, dz);
  if (dist >= r) return null;
  const fall = cfg.falloff ? 1 - dist / r : 1;
  if (fall <= 0) return null;
  const mag = cfg.impulse * fall * mass;
  const len = dist > 1e-6 ? dist : 1;
  return {
    x: (dx / len) * mag,
    y: cfg.up * fall * mass,
    z: (dz / len) * mag,
  };
}

/** Swept slash-wave knockback in a yaw-facing cone. */
export function waveImpulse(
  cx: number,
  cy: number,
  bx: number,
  bz: number,
  mass: number,
  front: number,
  yaw: number,
  halfAngle: number,
  knockback: number,
): { x: number; y: number; z: number } | null {
  if (knockback <= 0) return null;
  const cz = 0;
  const dx = bx - cx;
  const dz = bz - cz;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05 || dist > front) return null;
  const angle = Math.atan2(dx, dz);
  let delta = angle - yaw;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  if (Math.abs(delta) > halfAngle) return null;
  const mag = knockback * mass;
  return { x: Math.sin(yaw) * mag, y: 0, z: Math.cos(yaw) * mag };
}