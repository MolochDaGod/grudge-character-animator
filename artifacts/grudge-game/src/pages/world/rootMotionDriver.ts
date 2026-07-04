// ── Synthetic root-motion driver ─────────────────────────────────────────────
//
// Baked Bip001 clips are rotation-only, so traversal Y/XZ travel is applied here
// using locomotionAtlas rootMotion hints synced to overlay playback.

import type { RootMotionHint } from "@workspace/game-content";
import { bodyForwardXZ, burstWeight } from "./motionMath";

export interface RootMotionSession {
  active: boolean;
  elapsed: number;
  duration: number;
  yPeak: number;
  xzSpeed: number;
  faceYaw: number;
  useCamForward: boolean;
  camYaw: number;
}

export function createRootMotionSession(): RootMotionSession {
  return {
    active: false,
    elapsed: 0,
    duration: 0,
    yPeak: 0,
    xzSpeed: 0,
    faceYaw: 0,
    useCamForward: false,
    camYaw: 0,
  };
}

export function startRootMotion(
  session: RootMotionSession,
  hint: RootMotionHint | undefined,
  faceYaw: number,
  camYaw?: number,
): void {
  if (!hint || (!hint.yPeak && !hint.xzSpeed)) return;
  session.active = true;
  session.elapsed = 0;
  session.duration = hint.duration ?? 0.6;
  session.yPeak = hint.yPeak ?? 0;
  session.xzSpeed = hint.xzSpeed ?? 0;
  session.faceYaw = faceYaw;
  session.useCamForward = typeof camYaw === "number";
  session.camYaw = camYaw ?? 0;
}

export function cancelRootMotion(session: RootMotionSession): void {
  session.active = false;
  session.elapsed = 0;
}

/**
 * Advance root motion; returns optional Y and XZ velocity deltas for this frame.
 */
export function tickRootMotion(
  session: RootMotionSession,
  delta: number,
): { y?: number; x?: number; z?: number } | null {
  if (!session.active) return null;
  session.elapsed += delta;
  const w = burstWeight(session.elapsed, session.duration);
  if (w <= 0) {
    cancelRootMotion(session);
    return null;
  }
  const out: { y?: number; x?: number; z?: number } = {};
  if (session.yPeak !== 0) out.y = session.yPeak * w;
  if (session.xzSpeed !== 0) {
    const f = session.useCamForward
      ? { x: -Math.sin(session.camYaw), z: -Math.cos(session.camYaw) }
      : bodyForwardXZ(session.faceYaw);
    out.x = f.x * session.xzSpeed * w;
    out.z = f.z * session.xzSpeed * w;
  }
  return out;
}

/** Sync session elapsed to overlay normalized progress (0..1). */
export function syncRootMotionToOverlay(
  session: RootMotionSession,
  progress: number,
): void {
  if (!session.active || session.duration <= 0) return;
  session.elapsed = progress * session.duration;
}