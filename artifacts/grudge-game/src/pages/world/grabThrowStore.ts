// ── Spear grab-throw runtime state (Scorpion / Smash Link style) ─────────────
//
// Driven by skill anim `wall_grab` / `spear_grab`. Sequence:
//   cast → fly projectile → (hit) stun + pull → over-shoulder throw arc
// Miss: projectile expires, anim still plays out.

import type { RapierRigidBody } from "@react-three/rapier";
import {
  beginSpearGrabCast,
  createSpearGrabTiming,
  SPEAR_GRAB_RANGE,
  SPEAR_GRAB_TIMING,
  SPEAR_PULL_NEAR,
  spearHitTest,
  spearProjectilePos,
  spearPullVelocity,
  spearThrowArc,
  tickSpearGrabTiming,
  type SpearGrabPhase,
  type SpearGrabTimingState,
} from "./spearGrabMath";
import { getDummyBody, listDummyIds, stunDummy } from "./parryStore";
import { camState, playerPos, softLock, softLockTargetPos } from "./worldStore";

export interface GrabThrowLive {
  active: boolean;
  phase: SpearGrabPhase;
  /** Target dummy id when hooked. */
  targetId: number | null;
  /** Projectile world pos for VFX. */
  projX: number;
  projY: number;
  projZ: number;
  /** Line origin (hand approx). */
  originX: number;
  originY: number;
  originZ: number;
  token: number;
}

export const grabThrowLive: GrabThrowLive = {
  active: false,
  phase: "idle",
  targetId: null,
  projX: 0,
  projY: 0,
  projZ: 0,
  originX: 0,
  originY: 0,
  originZ: 0,
  token: 0,
};

const timing: SpearGrabTimingState = createSpearGrabTiming();
let dirX = 0;
let dirY = 0;
let dirZ = 1;
let faceYaw = 0;
let hooked = false;
let throwStartY = 1;

const grabListeners = new Set<() => void>();

export function subscribeGrabThrow(cb: () => void): () => void {
  grabListeners.add(cb);
  return () => grabListeners.delete(cb);
}

function bump(): void {
  grabThrowLive.token++;
  for (const fn of grabListeners) fn();
}

export function isGrabThrowActive(): boolean {
  return grabThrowLive.active && grabThrowLive.phase !== "done" && grabThrowLive.phase !== "idle";
}

/**
 * Start a spear grab. Prefer soft-lock target, else fire along camera-forward.
 * Returns false if already mid-grab.
 */
export function beginSpearGrabThrow(opts?: {
  handX?: number;
  handY?: number;
  handZ?: number;
  faceYaw?: number;
}): boolean {
  if (isGrabThrowActive()) return false;

  faceYaw = opts?.faceYaw ?? Math.atan2(-Math.sin(camState.yaw), -Math.cos(camState.yaw));
  const lock = softLockTargetPos();
  const ox = opts?.handX ?? playerPos.x;
  const oy = opts?.handY ?? playerPos.y + 1.15;
  const oz = opts?.handZ ?? playerPos.z;

  if (lock) {
    dirX = lock.x - ox;
    dirY = lock.y + 0.7 - oy;
    dirZ = lock.z - oz;
    // Prefer soft-lock id when in range.
    if (softLock.targetId != null && Math.hypot(dirX, dirZ) <= SPEAR_GRAB_RANGE) {
      grabThrowLive.targetId = softLock.targetId;
    } else {
      grabThrowLive.targetId = null;
    }
  } else {
    dirX = Math.sin(faceYaw);
    dirY = 0.05;
    dirZ = Math.cos(faceYaw);
    grabThrowLive.targetId = null;
  }

  const len = Math.hypot(dirX, dirY, dirZ) || 1;
  dirX /= len;
  dirY /= len;
  dirZ /= len;

  beginSpearGrabCast(timing);
  hooked = false;
  grabThrowLive.active = true;
  grabThrowLive.phase = "cast";
  grabThrowLive.originX = ox;
  grabThrowLive.originY = oy;
  grabThrowLive.originZ = oz;
  grabThrowLive.projX = ox;
  grabThrowLive.projY = oy;
  grabThrowLive.projZ = oz;
  bump();
  return true;
}

function endGrab(): void {
  grabThrowLive.active = false;
  grabThrowLive.phase = "idle";
  grabThrowLive.targetId = null;
  hooked = false;
  timing.phase = "idle";
  timing.phaseT = 0;
  bump();
}

/**
 * Tick grab-throw. Mutates hooked dummy body (pull + throw arc). Call once per frame
 * from GameCharacter after skill starts.
 */
export function tickSpearGrabThrow(delta: number, faceYawNow: number): void {
  if (!grabThrowLive.active) return;
  faceYaw = faceYawNow;

  // Refresh hand origin each frame so the line tracks the caster.
  grabThrowLive.originX = playerPos.x + Math.sin(faceYaw) * 0.35;
  grabThrowLive.originY = playerPos.y + 1.15;
  grabThrowLive.originZ = playerPos.z + Math.cos(faceYaw) * 0.35;

  let pullClose = false;
  const tid = grabThrowLive.targetId;
  let body: RapierRigidBody | undefined = tid != null ? getDummyBody(tid) : undefined;

  if (timing.phase === "fly") {
    const proj = spearProjectilePos(
      grabThrowLive.originX,
      grabThrowLive.originY,
      grabThrowLive.originZ,
      dirX,
      dirY,
      dirZ,
      timing.phaseT,
    );
    grabThrowLive.projX = proj.x;
    grabThrowLive.projY = proj.y;
    grabThrowLive.projZ = proj.z;

    // Hit-test soft-lock target first, else nearest dummy in path.
    if (tid != null && body) {
      const t = body.translation();
      if (spearHitTest(proj, t)) {
        hooked = true;
        stunDummy(tid, SPEAR_GRAB_TIMING.stun);
      }
    }
    if (!hooked) {
      for (const id of listDummyIds()) {
        const b = getDummyBody(id);
        if (!b) continue;
        const t = b.translation();
        if (spearHitTest(proj, t)) {
          grabThrowLive.targetId = id;
          hooked = true;
          stunDummy(id, SPEAR_GRAB_TIMING.stun);
          break;
        }
      }
    }

    // Range cap.
    const flown = Math.hypot(
      proj.x - grabThrowLive.originX,
      proj.z - grabThrowLive.originZ,
    );
    if (flown >= SPEAR_GRAB_RANGE) {
      timing.phaseT = SPEAR_GRAB_TIMING.flyMax; // force miss expire next tick
    }
  }

  if (timing.phase === "pull" && tid != null && body) {
    const t = body.translation();
    const dist = Math.hypot(t.x - playerPos.x, t.z - playerPos.z);
    pullClose = dist <= SPEAR_PULL_NEAR;
    const v = spearPullVelocity(t.x, t.y, t.z, playerPos.x, playerPos.y, playerPos.z);
    body.setLinvel({ x: v.x, y: v.y, z: v.z }, true);
    body.wakeUp();
    // Keep stun active while pulling.
    stunDummy(tid, SPEAR_GRAB_TIMING.stun);
    grabThrowLive.projX = t.x;
    grabThrowLive.projY = t.y + 0.7;
    grabThrowLive.projZ = t.z;
  }

  if (timing.phase === "throw" && tid != null && body) {
    if (timing.phaseT < delta * 1.5) {
      // Capture start height once.
      throwStartY = body.translation().y;
    }
    const u = Math.min(1, timing.phaseT / SPEAR_GRAB_TIMING.throw);
    const arc = spearThrowArc(playerPos.x, playerPos.y, playerPos.z, faceYaw, u);
    body.setTranslation({ x: arc.x, y: arc.y, z: arc.z }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.wakeUp();
    stunDummy(tid, 0.6);
    grabThrowLive.projX = arc.x;
    grabThrowLive.projY = arc.y;
    grabThrowLive.projZ = arc.z;
    // At end of throw, slam into ground with residual velocity.
    if (u >= 0.98) {
      const fx = Math.sin(faceYaw);
      const fz = Math.cos(faceYaw);
      body.setLinvel({ x: fx * 3.2, y: -4.5, z: fz * 3.2 }, true);
    }
  }

  const done = tickSpearGrabTiming(timing, delta, { hooked, pullClose });
  grabThrowLive.phase = timing.phase;
  bump();

  if (done) endGrab();
}

export function cancelSpearGrabThrow(): void {
  if (grabThrowLive.active) endGrab();
}

// silence unused if tree-shaken
void throwStartY;
