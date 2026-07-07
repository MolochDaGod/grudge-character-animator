// ── Collision decision math (pure, GPU-free, headless-testable) ──────────────
//
// The raycasting itself (against the loaded course BVH) lives in collision.ts and
// needs THREE; these are the plain-number decisions layered on top of the ray
// hits so they can be unit-tested without geometry.

/**
 * Slide a desired horizontal move (dx,dz) along a wall whose outward normal is
 * (nx,nz). Removes only the component pushing INTO the wall (negative dot), so
 * motion parallel to the wall is preserved and motion away from it is untouched.
 */
export function slideAlongWall(
  dx: number,
  dz: number,
  nx: number,
  nz: number,
): { dx: number; dz: number } {
  const nlen = Math.hypot(nx, nz);
  if (nlen < 1e-9) return { dx, dz };
  const ux = nx / nlen;
  const uz = nz / nlen;
  const dot = dx * ux + dz * uz;
  if (dot >= 0) return { dx, dz }; // moving away from / along the wall
  return { dx: dx - dot * ux, dz: dz - dot * uz };
}

/**
 * Resolve the player's vertical state against a sampled ground height for this
 * frame. Returns the new Y, vertical velocity, and grounded flag.
 *
 * - `groundY` is the highest walkable surface under the player (null = void →
 *   the flat base plane handled by the caller).
 * - A small `stepUp` lets the player snap up low ledges/stairs while grounded or
 *   descending; it never snaps up while ascending (jumping) so jumps clear.
 */
export function resolveVertical(
  y: number,
  velY: number,
  groundY: number,
  dt: number,
  gravity: number,
  stepUp: number,
): { y: number; velY: number; grounded: boolean } {
  const ascending = velY > 0.001;
  // Snap to ground when at/under it, or within stepUp while not ascending.
  if (!ascending && y <= groundY + stepUp) {
    return { y: groundY, velY: 0, grounded: true };
  }
  let nv = velY + gravity * dt;
  let ny = y + nv * dt;
  if (ny <= groundY) {
    ny = groundY;
    nv = 0;
    return { y: ny, velY: nv, grounded: true };
  }
  return { y: ny, velY: nv, grounded: false };
}

/**
 * Ease one axis of the model's recentering offset so the skeleton root (hips)
 * settles onto the rig origin (the ground ring). `c` is the current offset on
 * this axis; `residual` is the measured hips coordinate in the rig's local frame
 * (with `c` already applied). Returns the new offset, moving a fraction
 * `1 - e^(-k·dt)` of the way toward cancelling the residual. Anchoring on the
 * root (which sits between the feet and moves smoothly) removes a clip's constant
 * off-center placement (aim leans, strafes) without the per-stride lurch you get
 * from chasing the swinging foot-midpoint, so the body stays planted in the ring.
 */
export function recenterStep(
  c: number,
  residual: number,
  dt: number,
  k: number,
): number {
  const a = 1 - Math.exp(-k * dt);
  return c - residual * a;
}

/**
 * Exponential decay of a recenter offset back toward zero. Used while a one-shot
 * action (roll/throw/death) or traversal owns displacement and must NOT be
 * recentered — the body is eased back to its neutral offset instead of snapped.
 */
export function decayToZero(c: number, dt: number, k: number): number {
  return c * Math.exp(-k * dt);
}

/**
 * Smoothed rig-local Y sink so animated feet sit on the ground plane.
 * `footLift` is min(footY) − groundY; positive means the pose is floating.
 */
export function groundSinkStep(
  current: number,
  footLift: number,
  dt: number,
  k = 12,
  threshold = 0.012,
): number {
  const target = footLift > threshold ? -footLift : 0;
  const a = 1 - Math.exp(-k * dt);
  return current + (target - current) * a;
}

/** Even angular offsets (radians) for N capsule probe rays around the player. */
export function probeAngles(count: number): number[] {
  const out: number[] = [];
  const n = Math.max(1, count);
  for (let i = 0; i < n; i++) out.push((i / n) * Math.PI * 2);
  return out;
}

/**
 * Soft deadzone for the recenter residual. Returns 0 while `|v| <= dz`, then the
 * sign-preserving amount past `dz`. Anchoring the body on the hips forces the
 * root to the ring centre, but a stance legitimately shifts the hips relative to
 * the planted feet (an aim lean, a weight shift on weapon equip). Without a
 * deadzone the recenter "corrects" that natural offset and drags the planted
 * feet sideways for the length of the clip crossfade — the transient leg slide
 * you see the instant a weapon attaches. Ignoring small offsets keeps the root
 * roughly between the feet (what we want) while leaving a stance's lean alone;
 * only accumulated drift past `dz` is pulled back.
 */
export function deadzone(v: number, dz: number): number {
  const a = Math.abs(v);
  return a <= dz ? 0 : (a - dz) * Math.sign(v);
}
