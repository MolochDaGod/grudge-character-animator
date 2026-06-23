// Pure ballistics math for the shooter — bullet spread cones, recoil kicks, and
// projectile arc integration. No three / no GPU, so it can be reasoned about (and
// sanity-checked) headlessly alongside `aimMath.ts`. Operates on plain {x,y,z}
// records; the rig feeds it the live aim dir + a RNG and reads back perturbed
// dirs / kicks. Keeping it here (not inline in the rig) lets the headless harness
// assert the real code the renderer runs.

import type { Vec3 } from "./aimMath";

function len(v: Vec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

function norm(v: Vec3): Vec3 {
  const l = len(v) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

/**
 * Perturb a unit aim `dir` by a random offset inside a cone of half-angle
 * `spreadDeg` (degrees), returning a fresh unit vector. `spreadDeg <= 0` returns
 * the (normalized) input unchanged — a pin-accurate shot (sniper). Larger angles
 * scatter wider (shotgun pellets, hip-fire). `rng` is injected (defaults to
 * Math.random) so the harness can drive it deterministically.
 *
 * The offset is sampled uniformly over the cone's cap disk (r = max·√u) so the
 * scatter doesn't bunch toward the center. The returned dir always satisfies
 * dot(result, dir) >= cos(spreadRad) — i.e. it never leaves the cone.
 */
export function spreadDir(
  dir: Vec3,
  spreadDeg: number,
  rng: () => number = Math.random,
): Vec3 {
  const f = norm(dir);
  if (spreadDeg <= 0) return f;
  // Orthonormal basis around the forward dir. Pick a world up that isn't
  // (anti)parallel to f so the cross product is well-conditioned.
  const up: Vec3 = Math.abs(f.y) > 0.99 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const right = norm(cross(up, f));
  const realUp = cross(f, right); // already unit (f ⟂ right, both unit)
  const maxRad = (spreadDeg * Math.PI) / 180;
  const theta = maxRad * Math.sqrt(Math.max(0, Math.min(1, rng())));
  const phi = 2 * Math.PI * rng();
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const dx = sinT * Math.cos(phi);
  const dy = sinT * Math.sin(phi);
  return norm({
    x: cosT * f.x + dx * right.x + dy * realUp.x,
    y: cosT * f.y + dx * right.y + dy * realUp.y,
    z: cosT * f.z + dx * right.z + dy * realUp.z,
  });
}

// Base camera kick + weapon kickback for a recoilScale of 1 (a plain rifle).
// Scaled per-weapon by `recoilScale`; the rig clamps the accumulated values so
// sustained fire can't spiral the camera off into the sky.
export const BASE_RECOIL_PITCH = 0.012; // radians of upward climb per shot
export const BASE_RECOIL_YAW = 0.006; // radians of random horizontal jitter
export const BASE_RECOIL_WEAPON = 0.045; // local +Z kickback (Heavy units)

export interface RecoilKick {
  /** Upward pitch climb (radians, always positive). */
  pitch: number;
  /** Horizontal jitter (radians, signed). */
  yaw: number;
  /** Weapon mesh kickback along local +Z (Heavy units, positive). */
  weapon: number;
}

/**
 * One shot's recoil impulse for the given `recoilScale` (1 = rifle, <1 gentle
 * bow, >1 heavy sniper/rpg). Pitch + weapon kick scale linearly; yaw is a
 * symmetric random jitter in ±BASE_RECOIL_YAW·scale. `rng` injected for tests.
 */
export function recoilKick(
  recoilScale: number,
  rng: () => number = Math.random,
): RecoilKick {
  const s = Math.max(0, recoilScale);
  return {
    pitch: BASE_RECOIL_PITCH * s,
    yaw: (rng() - 0.5) * 2 * BASE_RECOIL_YAW * s,
    weapon: BASE_RECOIL_WEAPON * s,
  };
}

// Arc strengths (gravity, Heavy units/s²) for projectile weapons. The bow drops
// harder than the flatter, faster rocket so each demands different lead.
export const RPG_GRAVITY = -9;
export const BOW_GRAVITY = -16;

export interface ProjectileState {
  pos: Vec3;
  vel: Vec3;
}

/**
 * Advance a ballistic projectile one step under constant `gravity` (negative).
 * Semi-implicit Euler (gravity applied to velocity first, then position) so the
 * arc matches the renderer's per-frame integrator. Returns fresh vectors —
 * callers own copying back. Pure, so the harness can assert the arc drops.
 */
export function stepProjectile(
  s: ProjectileState,
  dt: number,
  gravity: number,
): ProjectileState {
  const vel: Vec3 = { x: s.vel.x, y: s.vel.y + gravity * dt, z: s.vel.z };
  const pos: Vec3 = {
    x: s.pos.x + vel.x * dt,
    y: s.pos.y + vel.y * dt,
    z: s.pos.z + vel.z * dt,
  };
  return { pos, vel };
}
