// ── Raycast + projectile math (headless-testable) ────────────────────────────
//
// Pure, framework-agnostic hitscan and projectile helpers. No Three.js / Rapier
// imports — runtimes adapt these vectors to their engine of choice.
//
// Best practices encoded here:
//   • Hitscan: unit direction, finite max range, first-hit wins (sorted t).
//   • Projectiles: gravity arc, max lifetime, optional drag, sphere hit tests.
//   • Origin: muzzle/hand offset along facing + aim; never shoot from feet.
//   • Self-exclusion: callers pass ignoreIds; we never auto-hit origin sphere.

/** 3D vector for combat ray/projectile math (distinct from fishingPhysics.Vec3). */
export interface RayVec3 {
  x: number;
  y: number;
  z: number;
}

/** @deprecated Prefer RayVec3 — alias kept for local call-site clarity. */
export type CombatVec3 = RayVec3;

export interface Ray {
  origin: RayVec3;
  /** Must be unit length for correct distance results. */
  dir: RayVec3;
}

export interface SphereTarget {
  id: string | number;
  center: RayVec3;
  radius: number;
}

export interface HitscanHit {
  id: string | number;
  /** Distance along the ray to the hit point (metres). */
  distance: number;
  point: RayVec3;
  normal: RayVec3;
}

export interface HitscanParams {
  ray: Ray;
  /** Max travel distance (m). Default 80. */
  maxRange?: number;
  targets: SphereTarget[];
  /** Skip these target ids (self / allies). */
  ignoreIds?: ReadonlySet<string | number> | Array<string | number>;
}

export interface ProjectileState {
  pos: RayVec3;
  vel: RayVec3;
  /** Seconds since launch. */
  age: number;
  alive: boolean;
}

export interface ProjectileConfig {
  /** Launch speed (m/s). */
  speed: number;
  /** Gravity on Y (m/s²). Default 9.81. Set 0 for flat laser. */
  gravity?: number;
  /** Linear drag coefficient (0 = none). */
  drag?: number;
  /** Max lifetime (s). Default 4. */
  maxAge?: number;
  /** Collision sphere radius (m). Default 0.12. */
  radius?: number;
}

export interface ProjectileTickResult {
  state: ProjectileState;
  hit: HitscanHit | null;
  /** True when lifetime expired or left bounds without a hit. */
  expired: boolean;
}

function len3(v: RayVec3): number {
  return Math.hypot(v.x, v.y, v.z);
}

function norm3(v: RayVec3): RayVec3 {
  const L = len3(v) || 1e-9;
  return { x: v.x / L, y: v.y / L, z: v.z / L };
}

export function add3(a: RayVec3, b: RayVec3): RayVec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function scale3(a: RayVec3, s: number): RayVec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function sub3(a: RayVec3, b: RayVec3): RayVec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function dot3(a: RayVec3, b: RayVec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/**
 * Build a unit aim ray from an eye/muzzle origin toward a world aim point.
 * Falls back to face-forward if aim ≈ origin.
 */
export function aimRayFromPoints(origin: RayVec3, aimPoint: RayVec3, faceYaw = 0): Ray {
  const d = sub3(aimPoint, origin);
  const L = len3(d);
  if (L < 1e-4) {
    return {
      origin,
      dir: { x: Math.sin(faceYaw), y: 0, z: Math.cos(faceYaw) },
    };
  }
  return { origin, dir: { x: d.x / L, y: d.y / L, z: d.z / L } };
}

/**
 * Muzzle / casting origin: body position + height + forward offset along yaw.
 * `height` ≈ 1.15 hand, `forward` ≈ 0.55 arm reach.
 */
export function muzzleOrigin(
  body: RayVec3,
  faceYaw: number,
  height = 1.15,
  forward = 0.55,
  side = 0,
): RayVec3 {
  const fx = Math.sin(faceYaw);
  const fz = Math.cos(faceYaw);
  // Right vector on XZ.
  const rx = fz;
  const rz = -fx;
  return {
    x: body.x + fx * forward + rx * side,
    y: body.y + height,
    z: body.z + fz * forward + rz * side,
  };
}

/**
 * Analytic ray–sphere intersection. Returns nearest positive t, or null.
 * Sphere equation |O + tD − C|² = r² with unit D.
 */
export function raySphereT(
  origin: RayVec3,
  dir: RayVec3,
  center: RayVec3,
  radius: number,
): number | null {
  const oc = sub3(origin, center);
  const b = dot3(oc, dir);
  const c = dot3(oc, oc) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const t0 = -b - s;
  const t1 = -b + s;
  if (t0 > 1e-5) return t0;
  if (t1 > 1e-5) return t1;
  return null;
}

/**
 * Hitscan: first sphere hit along the ray within maxRange.
 * Targets are tested independently; lowest t wins (accurate multi-target pick).
 */
export function hitscan(params: HitscanParams): HitscanHit | null {
  const maxRange = params.maxRange ?? 80;
  const { origin, dir } = params.ray;
  const ignore = toIgnoreSet(params.ignoreIds);
  let best: HitscanHit | null = null;

  for (const t of params.targets) {
    if (ignore.has(t.id)) continue;
    const dist = raySphereT(origin, dir, t.center, t.radius);
    if (dist == null || dist > maxRange) continue;
    if (best && dist >= best.distance) continue;
    const point = add3(origin, scale3(dir, dist));
    const n = norm3(sub3(point, t.center));
    best = { id: t.id, distance: dist, point, normal: n };
  }
  return best;
}

/**
 * Multi-hit hitscan (pierce). Returns all hits sorted by distance ascending.
 */
export function hitscanAll(params: HitscanParams): HitscanHit[] {
  const maxRange = params.maxRange ?? 80;
  const { origin, dir } = params.ray;
  const ignore = toIgnoreSet(params.ignoreIds);
  const out: HitscanHit[] = [];
  for (const t of params.targets) {
    if (ignore.has(t.id)) continue;
    const dist = raySphereT(origin, dir, t.center, t.radius);
    if (dist == null || dist > maxRange) continue;
    const point = add3(origin, scale3(dir, dist));
    out.push({
      id: t.id,
      distance: dist,
      point,
      normal: norm3(sub3(point, t.center)),
    });
  }
  out.sort((a, b) => a.distance - b.distance);
  return out;
}

function toIgnoreSet(
  ids?: ReadonlySet<string | number> | Array<string | number>,
): Set<string | number> {
  if (!ids) return new Set();
  return ids instanceof Set ? ids : new Set(ids);
}

/** Launch a projectile along a unit dir with configured speed. */
export function launchProjectile(
  origin: RayVec3,
  dir: RayVec3,
  cfg: ProjectileConfig,
): ProjectileState {
  const d = norm3(dir);
  const speed = Math.max(0.1, cfg.speed);
  return {
    pos: { ...origin },
    vel: { x: d.x * speed, y: d.y * speed, z: d.z * speed },
    age: 0,
    alive: true,
  };
}

/**
 * Integrate one projectile step. Sphere–sphere tests vs targets each frame.
 * Prefer small fixed dt (e.g. 1/60) for stability.
 */
export function tickProjectile(
  state: ProjectileState,
  cfg: ProjectileConfig,
  dt: number,
  targets: SphereTarget[],
  ignoreIds?: ReadonlySet<string | number> | Array<string | number>,
): ProjectileTickResult {
  if (!state.alive || dt <= 0) {
    return { state, hit: null, expired: !state.alive };
  }

  const gravity = cfg.gravity ?? 9.81;
  const drag = Math.max(0, cfg.drag ?? 0);
  const maxAge = cfg.maxAge ?? 4;
  const radius = cfg.radius ?? 0.12;
  const ignore = toIgnoreSet(ignoreIds);

  // Drag + gravity.
  if (drag > 0) {
    const damp = Math.exp(-drag * dt);
    state.vel.x *= damp;
    state.vel.y *= damp;
    state.vel.z *= damp;
  }
  state.vel.y -= gravity * dt;

  const next = add3(state.pos, scale3(state.vel, dt));
  // Segment test: ray from old pos through travel for continuous collision.
  const travel = sub3(next, state.pos);
  const travelLen = len3(travel);
  const dir = travelLen > 1e-8 ? scale3(travel, 1 / travelLen) : { x: 0, y: 0, z: 1 };
  const segHit = hitscan({
    ray: { origin: state.pos, dir },
    maxRange: travelLen + radius,
    targets: targets.map((t) => ({
      ...t,
      radius: t.radius + radius,
    })),
    ignoreIds: ignore,
  });

  state.age += dt;
  if (segHit) {
    state.pos = segHit.point;
    state.alive = false;
    return {
      state,
      hit: { ...segHit, id: segHit.id },
      expired: false,
    };
  }

  state.pos = next;
  if (state.age >= maxAge || state.pos.y < -50) {
    state.alive = false;
    return { state, hit: null, expired: true };
  }
  return { state, hit: null, expired: false };
}

/**
 * Ballistic launch direction: aim at point with given speed under gravity.
 * Returns unit dir, or null if target unreachable (speed too low).
 * 2D planar solve on the vertical plane containing origin→target.
 */
export function ballisticAimDir(
  origin: RayVec3,
  target: RayVec3,
  speed: number,
  gravity = 9.81,
  preferHighArc = false,
): RayVec3 | null {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dz = target.z - origin.z;
  const horiz = Math.hypot(dx, dz);
  if (horiz < 1e-4 && Math.abs(dy) < 1e-4) return null;
  const v2 = speed * speed;
  const g = gravity;
  const disc = v2 * v2 - g * (g * horiz * horiz + 2 * dy * v2);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const angLow = Math.atan2(v2 - root, g * horiz);
  const angHigh = Math.atan2(v2 + root, g * horiz);
  const ang = preferHighArc ? angHigh : angLow;
  const cos = Math.cos(ang);
  const sin = Math.sin(ang);
  const hDir = horiz > 1e-6 ? { x: dx / horiz, z: dz / horiz } : { x: 0, z: 1 };
  return { x: hDir.x * cos, y: sin, z: hDir.z * cos };
}

/** Default weapon ballistics by family (for adapters). */
export type BallisticProfileId =
  | "melee_none"
  | "hitscan_gun"
  | "hitscan_bow_flat"
  | "projectile_arrow"
  | "projectile_bolt"
  | "projectile_spell";

export interface BallisticProfile {
  id: BallisticProfileId;
  mode: "none" | "hitscan" | "projectile";
  maxRange: number;
  speed?: number;
  gravity?: number;
  radius?: number;
  maxAge?: number;
}

export const BALLISTICS_BY_ID: Record<BallisticProfileId, BallisticProfile> = {
  melee_none: { id: "melee_none", mode: "none", maxRange: 2.4 },
  hitscan_gun: { id: "hitscan_gun", mode: "hitscan", maxRange: 45 },
  hitscan_bow_flat: { id: "hitscan_bow_flat", mode: "hitscan", maxRange: 35 },
  projectile_arrow: {
    id: "projectile_arrow",
    mode: "projectile",
    maxRange: 40,
    speed: 28,
    gravity: 9.81,
    radius: 0.08,
    maxAge: 3.5,
  },
  projectile_bolt: {
    id: "projectile_bolt",
    mode: "projectile",
    maxRange: 32,
    speed: 34,
    gravity: 6,
    radius: 0.1,
    maxAge: 2.8,
  },
  projectile_spell: {
    id: "projectile_spell",
    mode: "projectile",
    maxRange: 28,
    speed: 18,
    gravity: 2.5,
    radius: 0.18,
    maxAge: 4,
  },
};

/** Map API weapon id → ballistic profile. */
export function ballisticsForApiWeapon(
  apiWeaponId: string | null | undefined,
): BallisticProfile {
  const id = (apiWeaponId ?? "").toUpperCase();
  switch (id) {
    case "GUN":
      return BALLISTICS_BY_ID.hitscan_gun;
    case "BOW":
      return BALLISTICS_BY_ID.projectile_arrow;
    case "CROSSBOW":
      return BALLISTICS_BY_ID.projectile_bolt;
    case "STAFF":
    case "WAND":
    case "TOME":
      return BALLISTICS_BY_ID.projectile_spell;
    case "SPEAR":
      // Light LMB is melee thrust; javelin skill can override to projectile.
      return BALLISTICS_BY_ID.melee_none;
    default:
      return BALLISTICS_BY_ID.melee_none;
  }
}
