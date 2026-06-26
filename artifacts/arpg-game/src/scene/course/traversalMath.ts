// ── Traversal math (pure, GPU-free, headless-testable) ───────────────────────
//
// All special-move geometry as plain-number functions: no THREE, no DOM, no
// raycasting. The controller (HeavyRig) owns the THREE objects and the per-frame
// state machine; it calls into these helpers so the arc/progress/grip math can be
// verified by the headless harness (visuals + real WebGL are unverifiable in the
// sandbox — no GPU).

export type VolumeKind =
  | "vault"
  | "crawl"
  | "hoop"
  | "deadlift"
  | "monkeybars";

/**
 * A placed interaction volume. `pos` is the center, `size` the FULL extents,
 * `yawDeg` the traversal/facing direction about +Y. Containment is treated as an
 * axis-aligned box (yaw only orients the traversal axis + the debug box) — a
 * deliberate simplification documented for the placement editor.
 */
export interface InteractionVolume {
  id: string;
  kind: VolumeKind;
  pos: [number, number, number];
  size: [number, number, number];
  yawDeg: number;
}

export function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOut(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

/** Smooth 0→1→0 vertical hump for a vault/leap of height `peak`. */
export function vaultLift(t: number, peak: number): number {
  return Math.sin(Math.PI * clamp01(t)) * peak;
}

/** Unit forward vector for a yaw about +Y, matching the controller's
 * `atan2(x, z)` facing convention (yaw 0 → +Z). */
export function yawForward(yawRad: number): { x: number; z: number } {
  return { x: Math.sin(yawRad), z: Math.cos(yawRad) };
}

export function aabbContains(
  v: InteractionVolume,
  x: number,
  y: number,
  z: number,
): boolean {
  const hx = v.size[0] / 2;
  const hy = v.size[1] / 2;
  const hz = v.size[2] / 2;
  return (
    x >= v.pos[0] - hx &&
    x <= v.pos[0] + hx &&
    y >= v.pos[1] - hy &&
    y <= v.pos[1] + hy &&
    z >= v.pos[2] - hz &&
    z <= v.pos[2] + hz
  );
}

export function aabbContainsXZ(
  v: InteractionVolume,
  x: number,
  z: number,
): boolean {
  const hx = v.size[0] / 2;
  const hz = v.size[2] / 2;
  return (
    x >= v.pos[0] - hx &&
    x <= v.pos[0] + hx &&
    z >= v.pos[2] - hz &&
    z <= v.pos[2] + hz
  );
}

/** First volume of `kind` whose AABB contains the point, else null. */
export function findVolumeAt(
  volumes: readonly InteractionVolume[],
  kind: VolumeKind,
  x: number,
  y: number,
  z: number,
): InteractionVolume | null {
  for (const v of volumes) {
    if (v.kind === kind && aabbContains(v, x, y, z)) return v;
  }
  return null;
}

/**
 * Scalar projection of point P onto segment A→B, returned as a clamped param
 * t∈[0,1] (0 = at A, 1 = at B). Used to track monkey-bar / zip progress along an
 * axis defined by a volume.
 */
export function projectOnSegment(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-9) return 0;
  const t = ((px - ax) * dx + (pz - az) * dz) / len2;
  return clamp01(t);
}

export interface BarAxis {
  /** Bar endpoints in world XZ at the bar height `y`. */
  ax: number;
  az: number;
  bx: number;
  bz: number;
  y: number;
}

/**
 * The horizontal bar line for a monkey-bars volume: a segment through the volume
 * center along its yaw forward axis, spanning the volume's depth (size.z), at the
 * top of the volume (where the bars hang). Travel runs A→B.
 */
export function monkeyBarAxis(v: InteractionVolume): BarAxis {
  const f = yawForward((v.yawDeg * Math.PI) / 180);
  const half = v.size[2] / 2;
  const topY = v.pos[1] + v.size[1] / 2;
  return {
    ax: v.pos[0] - f.x * half,
    az: v.pos[2] - f.z * half,
    bx: v.pos[0] + f.x * half,
    bz: v.pos[2] + f.z * half,
    y: topY,
  };
}

/** World point on a bar axis at param t∈[0,1]. */
export function barPointAt(
  bar: BarAxis,
  t: number,
): { x: number; y: number; z: number } {
  const u = clamp01(t);
  return {
    x: lerp(bar.ax, bar.bx, u),
    y: bar.y,
    z: lerp(bar.az, bar.bz, u),
  };
}

/**
 * Alternating hand-grip world targets while brachiating. As the body advances
 * (param `t`), the lead hand reaches ahead and the trail hand stays behind by
 * `spacing` (a fraction of the bar length), the pair swapping by `phase`
 * (a 0→1 saw that flips which hand leads). Returns both grip points, clamped to
 * the bar so hands never fly past the ends.
 */
export function monkeyBarHandTargets(
  bar: BarAxis,
  t: number,
  phase: number,
  spacing: number,
): {
  left: { x: number; y: number; z: number };
  right: { x: number; y: number; z: number };
} {
  // phase∈[0,1): <0.5 → right leads, ≥0.5 → left leads.
  const leadRight = phase % 1 < 0.5;
  const lead = clamp01(t + spacing * 0.5);
  const trail = clamp01(t - spacing * 0.5);
  const rightT = leadRight ? lead : trail;
  const leftT = leadRight ? trail : lead;
  return {
    left: barPointAt(bar, leftT),
    right: barPointAt(bar, rightT),
  };
}
