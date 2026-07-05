// ── Wall / ground impact detection for combat knockback ───────────────────────
//
// Pure motion-state helpers. Dummies.tsx runs the Rapier wall raycast and calls
// probeDummyImpacts so hard knockback into arena walls or air→ground slams fire
// earthquake VFX.

import { CLASH_PHYSICS } from "@workspace/game-content";

export interface DummyMotionTrack {
  prevVy: number;
  prevSpeed: number;
  airborne: boolean;
  wallCooldownUntil: number;
  groundCooldownUntil: number;
}

export function createDummyMotionTrack(): DummyMotionTrack {
  return {
    prevVy: 0,
    prevSpeed: 0,
    airborne: false,
    wallCooldownUntil: 0,
    groundCooldownUntil: 0,
  };
}

const AIR_THRESHOLD = 0.35;

export interface ImpactHit {
  kind: "wall" | "ground";
  x: number;
  y: number;
  z: number;
  /** Impact intensity 0..1 for VFX scaling. */
  power: number;
}

export interface DummyBodySample {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

/**
 * Detect wall slam and air-to-ground slam for a knocked-back dummy body.
 * Returns an impact event when thresholds are met (cooldown-gated).
 */
export function probeDummyImpacts(
  sample: DummyBodySample,
  track: DummyMotionTrack,
  groundY: number,
  now: number,
  wallNearby?: boolean,
): ImpactHit | null {
  const speed = Math.hypot(sample.vx, sample.vz);
  const wasAir = track.airborne;
  const nowAir = sample.y > groundY + AIR_THRESHOLD || sample.vy > 0.8;

  track.airborne = nowAir;

  if (
    wasAir &&
    !nowAir &&
    track.prevVy <= CLASH_PHYSICS.groundSlamMinVy &&
    now > track.groundCooldownUntil
  ) {
    const power = Math.min(1, Math.abs(track.prevVy) / 12);
    track.groundCooldownUntil = now + 600;
    track.prevVy = sample.vy;
    track.prevSpeed = speed;
    return { kind: "ground", x: sample.x, y: 0.05, z: sample.z, power };
  }

  if (
    speed >= CLASH_PHYSICS.wallImpactMinSpeed &&
    track.prevSpeed >= CLASH_PHYSICS.wallImpactMinSpeed &&
    speed < track.prevSpeed * 0.35 &&
    now > track.wallCooldownUntil &&
    wallNearby
  ) {
    const power = Math.min(1, track.prevSpeed / 14);
    track.wallCooldownUntil = now + 500;
    track.prevVy = sample.vy;
    track.prevSpeed = speed;
    const len = speed || 0.0001;
    return {
      kind: "wall",
      x: sample.x + (sample.vx / len) * 0.4,
      y: sample.y,
      z: sample.z + (sample.vz / len) * 0.4,
      power,
    };
  }

  track.prevVy = sample.vy;
  track.prevSpeed = speed;
  return null;
}