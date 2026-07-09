// ── Short-ledge / wall_climb math (headless-testable) ────────────────────────
//
// Professional edge detection for vaulting onto obstacles under LEDGE.MAX_HEIGHT
// (2 m). Pure numbers only — GameCharacter feeds Rapier ray samples in and uses
// the result to:
//   1. Place hand bones on the top lip of the building / cliff / kit solid
//   2. Drive the body onto the stand position while playing wall_climb
// Tall walls (> 2 m) keep the existing Conan-style wall-grab climb.

export const LEDGE = {
  /** Ignore kerbs / auto-step; vault only when the lip is at least this high (m). */
  MIN_HEIGHT: 0.45,
  /**
   * Max obstacle height (m) for the wall_climb quick vault. Taller faces use
   * wall-grab + climb loop instead.
   */
  MAX_HEIGHT: 2.0,
  /** Horizontal wall probe length (m) along facing. */
  WALL_RAY_LEN: 1.35,
  /** Max time-of-impact for "close enough to grab the lip". */
  WALL_DIST: 0.95,
  /** How far past the wall face (along −normal) the top-down probe sits (m). */
  TOP_INSET: 0.22,
  /** Extra height above expected top when casting the downward top probe (m). */
  TOP_PROBE_OVERSHOOT: 0.55,
  /** Hands rest this far onto the top surface from the outer edge (m). */
  HAND_INSET: 0.08,
  /** Slight lift so palms sit on the surface, not inside the collider (m). */
  HAND_LIFT: 0.03,
  /** Left/right hand half-separation along the wall tangent (m). */
  HAND_SPREAD: 0.28,
  /** Capsule-center stand point: this far onto the platform along −normal (m). */
  STAND_INSET: 0.62,
  /** Capsule half-extent (halfHeight 0.6 + radius 0.4) — center above feet. */
  CAPSULE_HALF: 1.0,
  /** Default vault window (s) synced to wall_climb ~1.8s with early settle. */
  VAULT_DURATION: 1.15,
  /** Fraction of vault where hands stay glued to the lip (then release to pull-up). */
  HAND_HOLD_FRAC: 0.62,
  /** Min wall normal.y rejection — nearly vertical face only. */
  MAX_FACE_NY: 0.35,
  /** Top surface must be walkable (upward normal). */
  MIN_TOP_NY: 0.55,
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

export type LedgeClass = "too_low" | "short_vault" | "tall_climb" | "too_high";

/**
 * Classify obstacle height relative to the short-vault band used by wall_climb.
 * - too_low: auto-step / walk over
 * - short_vault: wall_climb + hand latch (≤ 2 m)
 * - tall_climb: wall-grab continuous climb
 * - too_high: no automatic climb from ground (air latch may still apply)
 */
export function classifyLedgeHeight(height: number): LedgeClass {
  if (!Number.isFinite(height) || height < LEDGE.MIN_HEIGHT) return "too_low";
  if (height <= LEDGE.MAX_HEIGHT) return "short_vault";
  if (height <= LEDGE.MAX_HEIGHT * 2.5) return "tall_climb";
  return "too_high";
}

export function isShortVaultHeight(height: number): boolean {
  return classifyLedgeHeight(height) === "short_vault";
}

/**
 * Build world-space hand targets on the top lip. Edge is the lip center;
 * nx/nz is the OUTWARD wall normal (pointing away from the solid).
 * Hands sit slightly onto the top surface and left/right along the wall tangent.
 */
export function handTargetsFromEdge(
  edgeX: number,
  edgeY: number,
  edgeZ: number,
  nx: number,
  nz: number,
  spread: number = LEDGE.HAND_SPREAD,
  inset: number = LEDGE.HAND_INSET,
  lift: number = LEDGE.HAND_LIFT,
): { left: Vec3; right: Vec3 } {
  // Tangent along the wall face (right when facing into the wall).
  const tx = -nz;
  const tz = nx;
  const tLen = Math.hypot(tx, tz) || 1;
  const rx = (tx / tLen) * spread;
  const rz = (tz / tLen) * spread;
  // Onto the top: step along −normal (into the solid) from the outer edge.
  const ix = -nx * inset;
  const iz = -nz * inset;
  const y = edgeY + lift;
  return {
    left: { x: edgeX + ix - rx, y, z: edgeZ + iz - rz },
    right: { x: edgeX + ix + rx, y, z: edgeZ + iz + rz },
  };
}

/**
 * Capsule-center destination standing on the platform past the lip.
 * feetY_on_top ≈ edgeY; capsule center = edgeY + CAPSULE_HALF.
 */
export function standPoseFromEdge(
  edgeX: number,
  edgeY: number,
  edgeZ: number,
  nx: number,
  nz: number,
  inset: number = LEDGE.STAND_INSET,
  capsuleHalf: number = LEDGE.CAPSULE_HALF,
): Vec3 {
  return {
    x: edgeX - nx * inset,
    y: edgeY + capsuleHalf,
    z: edgeZ - nz * inset,
  };
}

export interface LedgeHit {
  /** Lip height above feet (m). */
  height: number;
  /** Outward wall normal (XZ). */
  nx: number;
  nz: number;
  /** Top lip center (outer edge of the walkable top). */
  edgeX: number;
  edgeY: number;
  edgeZ: number;
  /** Capsule center stand target on top. */
  standX: number;
  standY: number;
  standZ: number;
  handL: Vec3;
  handR: Vec3;
  /** Facing yaw into the wall (grab orientation). */
  faceYaw: number;
}

/**
 * Assemble a short-vault ledge from probe samples.
 * Returns null when height is outside the short-vault band or normals are bad.
 *
 * @param feetY player feet world Y
 * @param wallHitX/Z contact on the vertical face
 * @param wallNx/Nz outward normal (already flattened)
 * @param topY walkable top surface Y under the inset probe
 * @param topNy top surface upward normal Y component
 */
export function buildShortLedge(
  feetY: number,
  wallHitX: number,
  wallHitZ: number,
  wallNx: number,
  wallNz: number,
  topY: number,
  topNy: number,
): LedgeHit | null {
  if (topNy < LEDGE.MIN_TOP_NY) return null;
  const height = topY - feetY;
  if (!isShortVaultHeight(height)) return null;

  const nLen = Math.hypot(wallNx, wallNz) || 1;
  const nx = wallNx / nLen;
  const nz = wallNz / nLen;

  // Lip sits at the wall contact XZ, at the measured top height.
  const edgeX = wallHitX;
  const edgeY = topY;
  const edgeZ = wallHitZ;
  const stand = standPoseFromEdge(edgeX, edgeY, edgeZ, nx, nz);
  const hands = handTargetsFromEdge(edgeX, edgeY, edgeZ, nx, nz);

  return {
    height,
    nx,
    nz,
    edgeX,
    edgeY,
    edgeZ,
    standX: stand.x,
    standY: stand.y,
    standZ: stand.z,
    handL: hands.left,
    handR: hands.right,
    faceYaw: Math.atan2(-nx, -nz),
  };
}

/**
 * Smoothstep 0→1 vault progress helper (ease in/out for body travel).
 */
export function vaultEase(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/**
 * Body velocity to track the vault path from `from` toward `stand` over
 * remaining time. Used each frame while short-vault is active.
 */
export function shortVaultVelocity(
  from: Vec3,
  stand: Vec3,
  progress: number,
  duration: number,
): Vec3 {
  const ease = vaultEase(Math.min(1, Math.max(0, progress)));
  // Target point along the path (slight arc: rise early, settle late).
  const arc = Math.sin(Math.min(1, progress) * Math.PI) * 0.22;
  const tx = from.x + (stand.x - from.x) * ease;
  const ty = from.y + (stand.y - from.y) * ease + arc * (stand.y > from.y ? 1 : 0);
  const tz = from.z + (stand.z - from.z) * ease;
  // Chase remaining segment; clamp so we don't overshoot wildly near the end.
  const remain = Math.max(0.05, duration * (1 - progress));
  const gain = 1 / remain;
  return {
    x: (tx - from.x) * gain,
    y: (ty - from.y) * gain,
    z: (tz - from.z) * gain,
  };
}

/** Hand IK weight: full during latch, eases out after HAND_HOLD_FRAC. */
export function handIkWeightForVault(progress: number, holdFrac = LEDGE.HAND_HOLD_FRAC): number {
  if (progress <= holdFrac) return 1;
  if (progress >= 1) return 0;
  const t = (progress - holdFrac) / (1 - holdFrac);
  return 1 - vaultEase(t);
}

/**
 * Whether a grounded forward press should attempt a short vault this frame.
 * Jump press also qualifies (Space near a low ledge).
 */
export function shouldAttemptShortVault(
  grounded: boolean,
  movingForward: boolean,
  jumpPressed: boolean,
  alreadyVaulting: boolean,
  busy: boolean,
): boolean {
  if (alreadyVaulting || busy) return false;
  if (!grounded) return jumpPressed; // mid-air: only on jump into a short lip
  return movingForward || jumpPressed;
}
