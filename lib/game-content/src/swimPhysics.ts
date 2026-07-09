// ── Swimming physics + three-state locomotion ─────────────────────────────────
//
// States:
//   tread   — in water, no move intent → tread_water loop
//   swim    — in water, moving       → swim / swim_fast by gait
//   edge    — exiting at ledge/shore → swim_edge_exit one-shot + climb impulse
//
// Consumed by /world GameCharacter (Rapier). ARPG can reuse the same helpers when
// water volumes land in the gun-range course.

import { bakedPathForKey } from "./animDefaults";
import type { LocoBand } from "./animDefaults";

export type SwimPhase = "tread" | "swim" | "edge";

/** Stable baked paths for the three swim animations (+ fast variant). */
export const SWIM_CLIP = {
  tread: bakedPathForKey("tread_water") ?? "magic/standing idle",
  swim: bakedPathForKey("swim") ?? "locomotion/crawling",
  swimFast: bakedPathForKey("swim_fast") ?? "uploads_2026_06/locomotion/running",
  edgeExit: bakedPathForKey("swim_edge_exit") ?? "uploads/locomotion/Climbing_To_Top",
} as const;

export interface SwimPhysicsConfig {
  /** Horizontal swim speed (units/s). */
  horizontalSpeed: number;
  /** Sprint multiplier while swimming. */
  sprintMult: number;
  /** Target upward velocity when treading (buoyancy). */
  buoyancy: number;
  /** Downward velocity when diving (Ctrl / crouch in water). */
  sinkSpeed: number;
  /** Horizontal speed while climbing out at the edge. */
  edgeForwardMult: number;
  /** Upward speed while climbing out at the edge. */
  edgeUpSpeed: number;
  /** Overlay blend for swim locomotion over reduced gait. */
  overlayBlend: number;
}

export const DEFAULT_SWIM_PHYSICS: SwimPhysicsConfig = {
  horizontalSpeed: 2.6,
  sprintMult: 1.35,
  buoyancy: 0.35,
  sinkSpeed: -0.8,
  edgeForwardMult: 0.55,
  edgeUpSpeed: 0.9,
  overlayBlend: 0.72,
};

export interface SwimMoveInput {
  fwd: boolean;
  back: boolean;
  left: boolean;
  right: boolean;
  sprint: boolean;
  /** Ctrl — dive while swimming. */
  crouch: boolean;
}

export interface SwimVolumeBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/**
 * Classify swim animation phase from volume + input.
 * `edge` takes priority when near a ledge/shore and pressing forward.
 */
export function classifySwimPhase(
  inSwim: boolean,
  atEdge: boolean,
  moving: boolean,
): SwimPhase | null {
  if (!inSwim) return null;
  if (atEdge) return "edge";
  if (moving) return "swim";
  return "tread";
}

/**
 * Detect climb-out intent: shallow floor contact + forward, or surface near a
 * horizontal volume boundary while moving toward the edge.
 */
export function detectSwimEdge(
  vol: SwimVolumeBounds,
  x: number,
  y: number,
  z: number,
  dx: number,
  dz: number,
  grounded: boolean,
  moving: boolean,
  moveFwd: boolean,
): boolean {
  if (!moving || !moveFwd) return false;

  const depth = vol.maxY - vol.minY;
  const nearSurface = y >= vol.minY + depth * 0.4;

  // Shallow ledge exit: must be near the water surface, not the pool floor.
  if (grounded && nearSurface) return true;
  if (!nearSurface) return false;

  const margin = 0.5;
  const towardBoundary =
    (dx > 0.25 && x >= vol.maxX - margin) ||
    (dx < -0.25 && x <= vol.minX + margin) ||
    (dz > 0.25 && z >= vol.maxZ - margin) ||
    (dz < -0.25 && z <= vol.minZ + margin);

  return towardBoundary;
}

/** Map swim phase + gait to baked band path (tread / swim / swim_fast). */
export function swimBandForPhase(
  phase: SwimPhase,
  band: LocoBand,
  moving: boolean,
  sprint: boolean,
): string {
  if (phase === "edge") return SWIM_CLIP.edgeExit;
  if (phase === "tread" || band === "idle" || !moving) return SWIM_CLIP.tread;
  if (band === "sprint" || (band === "run" && sprint)) return SWIM_CLIP.swimFast;
  return SWIM_CLIP.swim;
}

export interface SwimVelocityResult {
  x: number;
  y: number;
  z: number;
  /** Whether gait blend should advance (false during tread / edge). */
  gaitMoving: boolean;
}

/**
 * Compute Rapier linvel for the active swim phase. Camera-relative `(dx,dz)` are
 * normalized horizontal intent.
 */
export function computeSwimVelocity(
  cfg: SwimPhysicsConfig,
  phase: SwimPhase,
  input: SwimMoveInput,
  dx: number,
  dz: number,
  currentLinY: number,
  groundedSpeed: number,
): SwimVelocityResult {
  if (phase === "edge") {
    return {
      x: dx * groundedSpeed * cfg.edgeForwardMult,
      y: cfg.edgeUpSpeed,
      z: dz * groundedSpeed * cfg.edgeForwardMult,
      gaitMoving: false,
    };
  }

  const moving = Math.hypot(dx, dz) > 0.05;
  if (!moving) {
    const y = input.crouch
      ? Math.min(currentLinY, cfg.sinkSpeed)
      : Math.max(currentLinY, cfg.buoyancy);
    return { x: 0, y, z: 0, gaitMoving: false };
  }

  const speed = input.sprint
    ? cfg.horizontalSpeed * cfg.sprintMult
    : cfg.horizontalSpeed;
  const y = input.crouch
    ? Math.min(currentLinY, cfg.sinkSpeed)
    : moving
      ? currentLinY
      : Math.max(currentLinY, cfg.buoyancy);

  return {
    x: dx * speed,
    y,
    z: dz * speed,
    gaitMoving: true,
  };
}