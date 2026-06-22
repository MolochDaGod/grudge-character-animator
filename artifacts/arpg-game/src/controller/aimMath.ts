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
