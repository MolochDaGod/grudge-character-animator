// ── Parkour math (headless-testable) ─────────────────────────────────────────
//
// Pure, GPU-free helpers for the /world parkour pass: wall-normal flattening,
// wall-run / climb / wall-jump velocity solves, and the wall-run gating + budget
// logic. They operate on plain numbers (no THREE, no Rapier, no React) so the
// headless harness can assert the *math* without a WebGL context.
//
// GameCharacter.tsx is the only runtime caller — it feeds live ray-cast normals
// and body velocities in and writes the results back onto the Rapier capsule.
// The actual on-screen/physics behaviour still needs a real GPU browser; this
// only guards the arithmetic against regressions.

/** Tunable parkour constants (sensible seeds; behaviour is GPU-only verifiable). */
export const PARKOUR = {
  /** Length (m) of the horizontal wall probe ray cast along the facing heading. */
  WALL_RAY_LEN: 1.4,
  /** timeOfImpact <= this ⇒ touching a wall (capsule r=0.4 + skin). */
  WALL_DIST: 0.85,
  /** Vertical climb speed (m/s) while holding climb against a wall. */
  CLIMB_SPEED: 2.8,
  /** Gentle push into the wall so the capsule stays attached while climbing. */
  CLIMB_STICK: 1.0,
  /** Seconds of wall-run lift budget (refills when grounded). */
  WALL_RUN_TIME: 1.2,
  /** Upward velocity held while wall-running (counters gravity). */
  WALL_RUN_LIFT: 1.4,
  /** Horizontal kick away from the wall on a wall jump. */
  WALL_JUMP_OUT: 6.0,
  /** Upward kick on a wall jump. */
  WALL_JUMP_UP: 6.2,
  /** Mid-air jumps allowed before re-grounding (1 ⇒ a single double-jump flip). */
  MAX_AIR_JUMPS: 1,
  /** Forward kick (m/s) added along the facing heading on a double-jump front flip. */
  FLIP_FORWARD_BOOST: 2.0,
  /**
   * Minimum into-wall press (0..1, normalized move dir vs −normal) needed to LATCH a
   * wall in mid-air. Keeps a plain vertical jump near a wall from sticking — you must
   * actively push toward the wall (Conan-style) to grab it.
   */
  GRAB_INTO_WALL_MIN: 0.25,
} as const;

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Flatten + normalize a ray-cast surface normal into the XZ plane. When the
 * flattened normal is degenerate (a perfectly vertical/flat hit), fall back to
 * the opposite of the facing heading so wall-jump/run always have a valid push.
 */
export function resolveWallNormal(nx: number, nz: number, headingYaw: number): Vec2 {
  const lenSq = nx * nx + nz * nz;
  if (lenSq > 1e-6) {
    const len = Math.sqrt(lenSq);
    return { x: nx / len, z: nz / len };
  }
  return { x: -Math.sin(headingYaw), z: -Math.cos(headingYaw) };
}

/**
 * Wall-run velocity: glide along the wall plane by stripping the into-wall
 * component of the desired move dir, renormalize, scale by `speed`, and hold an
 * upward lift (never below the current vertical velocity) so gravity is countered.
 * `nx/nz` is the (normalized) outward wall normal.
 */
export function wallRunVelocity(
  dx: number,
  dz: number,
  nx: number,
  nz: number,
  speed: number,
  linY: number,
  lift: number,
): Vec3 {
  // Component of the move dir pointing INTO the wall (along -normal).
  const into = dx * -nx + dz * -nz;
  let mx = dx;
  let mz = dz;
  if (into > 0) {
    mx = dx + nx * into;
    mz = dz + nz * into;
  }
  const ml = Math.hypot(mx, mz) || 1;
  mx /= ml;
  mz /= ml;
  return { x: mx * speed, y: Math.max(linY, lift), z: mz * speed };
}

/**
 * Climb velocity: ascend the wall while gently pressing into it (along -normal)
 * so the capsule stays attached. Horizontal steering is ignored mid-climb.
 */
export function climbVelocity(nx: number, nz: number, stick: number, climbSpeed: number): Vec3 {
  return { x: -nx * stick, y: climbSpeed, z: -nz * stick };
}

/** Wall-jump velocity: kick out along the wall normal with an upward lift. */
export function wallJumpVelocity(nx: number, nz: number, out: number, up: number): Vec3 {
  return { x: nx * out, y: up, z: nz * out };
}

/** What a Space/Jump press resolves to given the current state, in priority order. */
export type JumpKind = "ground" | "wall" | "flip" | "none";

/**
 * Resolve a jump press:
 *  • grounded            → a normal ground jump.
 *  • latched/touching a wall → a wall jump (kick away from the wall).
 *  • airborne with an air jump left → a FLIP (the double-jump front flip).
 *  • otherwise           → nothing (already used the mid-air jump).
 */
export function resolveJumpKind(
  grounded: boolean,
  onWall: boolean,
  airJumpsUsed: number,
  maxAirJumps: number,
): JumpKind {
  if (grounded) return "ground";
  if (onWall) return "wall";
  if (airJumpsUsed < maxAirJumps) return "flip";
  return "none";
}

/**
 * Double-jump front-flip velocity: keep the current horizontal momentum, add a
 * forward kick along the facing heading, and set a fresh upward velocity so the
 * flip gains height regardless of where in the fall it was triggered.
 */
export function flipJumpVelocity(
  linX: number,
  linZ: number,
  faceYaw: number,
  forwardBoost: number,
  up: number,
): Vec3 {
  return {
    x: linX + Math.sin(faceYaw) * forwardBoost,
    y: up,
    z: linZ + Math.cos(faceYaw) * forwardBoost,
  };
}

/**
 * Into-wall press: project the (already-normalized) move dir onto −normal. 1 ⇒
 * pushing straight into the wall, 0 ⇒ parallel, <0 ⇒ pulling away. Drives the
 * Conan-style "hold toward the wall to grab" gate.
 */
export function intoWallAmount(dx: number, dz: number, nx: number, nz: number): number {
  return dx * -nx + dz * -nz;
}

/**
 * Wall-grab gate: latch a wall in mid-air only while airborne, touching it, and
 * actively pressing into it past the threshold. (Once latched the caller keeps the
 * grab alive as long as the wall is still detected — see GameCharacter.)
 */
export function shouldGrabWall(
  grounded: boolean,
  onWall: boolean,
  intoWall: number,
  intoMin: number,
): boolean {
  return !grounded && onWall && intoWall >= intoMin;
}

/**
 * Wall-grab velocity while latched: ascend/descend/hold by `climbDir` (1 up, −1
 * down, 0 cling) at `climbSpeed`, while gently pressing into the wall (along
 * −normal) so the capsule stays attached. Horizontal steering is locked out.
 */
export function wallGrabVelocity(
  nx: number,
  nz: number,
  climbDir: number,
  climbSpeed: number,
  stick: number,
): Vec3 {
  return { x: -nx * stick, y: climbDir * climbSpeed, z: -nz * stick };
}

/** Mantle velocity: pop up and over a ledge (along −normal, into the wall) on top-out. */
export function mantleVelocity(nx: number, nz: number, out: number, up: number): Vec3 {
  return { x: -nx * out, y: up, z: -nz * out };
}

/** Facing yaw to adopt after a wall jump (turn to face the launch direction). */
export function wallJumpFaceYaw(nx: number, nz: number): number {
  return Math.atan2(nx, nz);
}

/**
 * Wall-run gating: only run a wall while touching it, not climbing, actively
 * moving, and with lift budget left. (`parkour.enabled` is checked separately.)
 */
export function canWallRun(
  onWall: boolean,
  climbing: boolean,
  moving: boolean,
  budget: number,
): boolean {
  return onWall && !climbing && moving && budget > 0;
}
