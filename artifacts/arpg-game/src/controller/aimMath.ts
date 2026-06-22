// Pure aiming math for the shooter — camera ray → world aim point. No three / no
// GPU so it can be reasoned about (and sanity-checked) headlessly. Operates on
// plain {x,y,z} records; the renderer feeds it the live camera world position +
// direction (both already in world space) and reads back the hit point.

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// Parametric distance t > 0 at which a ray (origin, dir) crosses the horizontal
// plane y = planeY, or null when it never does (ray parallel to / pointing away
// from the plane). `dir` need not be normalized for the sign test, but callers
// pass a unit dir so `t` reads as a world distance.
export function rayPlaneT(
  originY: number,
  dirY: number,
  planeY: number,
): number | null {
  if (Math.abs(dirY) < 1e-6) return null;
  const t = (planeY - originY) / dirY;
  return t > 0 ? t : null;
}

export interface AimHit {
  /** World point the reticle resolves to. */
  point: Vec3;
  /** True when the ray actually struck the ground within `maxDist`. */
  hit: boolean;
  /** World distance from origin to `point`. */
  dist: number;
}

// Resolve where the centered reticle points in the world: the ground-plane
// intersection of the camera ray, or a point `maxDist` down-range when the ray
// is at/above the horizon (so tracers always have somewhere to go).
export function groundHit(
  origin: Vec3,
  dir: Vec3,
  planeY: number,
  maxDist = 80,
): AimHit {
  const t = rayPlaneT(origin.y, dir.y, planeY);
  const grounded = t != null && t <= maxDist;
  const dist = grounded ? t : maxDist;
  return {
    point: {
      x: origin.x + dir.x * dist,
      y: origin.y + dir.y * dist,
      z: origin.z + dir.z * dist,
    },
    hit: grounded,
    dist,
  };
}

// ── Shooting-range target resolution ─────────────────────────────────────────
// A practice target's hit box, an axis-aligned box in world space. Kept as plain
// records so the resolver stays GPU-free and headlessly testable.
export interface TargetSpec {
  id: string;
  min: Vec3;
  max: Vec3;
}

export type ShotKind = "target" | "ground" | "miss";

export interface ShotResult {
  /** What the bullet struck first along the ray. */
  kind: ShotKind;
  /** Id of the hit target, or null for ground / miss. */
  targetId: string | null;
  /** World point the shot resolves to (for tracer + impact VFX). */
  point: Vec3;
  /** World distance from origin to `point`. */
  dist: number;
}

// Nearest positive parametric distance `t` at which a ray (origin, dir) enters an
// axis-aligned box [min, max] (slab method), or null when it never does. `dir`
// must be a unit vector for `t` to read as a world distance. When the origin is
// already inside the box the entry (exit) distance is returned.
export function rayAabbT(
  origin: Vec3,
  dir: Vec3,
  min: Vec3,
  max: Vec3,
): number | null {
  let tmin = -Infinity;
  let tmax = Infinity;
  const axes: ("x" | "y" | "z")[] = ["x", "y", "z"];
  for (const a of axes) {
    const o = origin[a];
    const d = dir[a];
    if (Math.abs(d) < 1e-9) {
      // Ray parallel to this slab — miss unless the origin lies within it.
      if (o < min[a] || o > max[a]) return null;
      continue;
    }
    let t1 = (min[a] - o) / d;
    let t2 = (max[a] - o) / d;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
  }
  if (tmax < tmin) return null; // no overlap → miss
  const t = tmin >= 0 ? tmin : tmax; // entry when outside, exit when inside
  return t > 0 ? t : null;
}

// Resolve a single hitscan shot against the practice targets and the ground
// plane, returning whichever is nearest along the ray. Targets above the floor
// are struck before the ground behind them; a low shot that meets the floor
// first reads as a ground hit. When nothing is in range it's a clean miss with
// the point placed `maxDist` down-range so a tracer still has somewhere to go.
export function resolveShot(
  origin: Vec3,
  dir: Vec3,
  planeY: number,
  targets: readonly TargetSpec[],
  maxDist = 120,
): ShotResult {
  let bestT = Infinity;
  let kind: ShotKind = "miss";
  let targetId: string | null = null;

  for (const tgt of targets) {
    const t = rayAabbT(origin, dir, tgt.min, tgt.max);
    if (t != null && t < bestT) {
      bestT = t;
      kind = "target";
      targetId = tgt.id;
    }
  }

  const gt = rayPlaneT(origin.y, dir.y, planeY);
  if (gt != null && gt < bestT) {
    bestT = gt;
    kind = "ground";
    targetId = null;
  }

  if (kind === "miss" || bestT > maxDist) {
    return {
      kind: "miss",
      targetId: null,
      point: {
        x: origin.x + dir.x * maxDist,
        y: origin.y + dir.y * maxDist,
        z: origin.z + dir.z * maxDist,
      },
      dist: maxDist,
    };
  }

  return {
    kind,
    targetId,
    point: {
      x: origin.x + dir.x * bestT,
      y: origin.y + dir.y * bestT,
      z: origin.z + dir.z * bestT,
    },
    dist: bestT,
  };
}
