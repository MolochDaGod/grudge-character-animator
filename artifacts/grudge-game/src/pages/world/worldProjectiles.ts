// ── World projectile runtime (adapts raycastMath to Rapier prop bodies) ─────
//
// Headless math lives in @workspace/game-content raycastMath. This module owns
// the short list of in-flight projectiles for /world and applies knockback on hit.

import {
  launchProjectile,
  tickProjectile,
  muzzleOrigin,
  aimRayFromPoints,
  hitscan,
  ballisticsForApiWeapon,
  type BallisticProfile,
  type ProjectileConfig,
  type ProjectileState,
  type SphereTarget,
  type RayVec3,
} from "@workspace/game-content";
import type { RapierRigidBody } from "@react-three/rapier";

export interface WorldProjectile {
  id: number;
  state: ProjectileState;
  cfg: ProjectileConfig;
  profile: BallisticProfile;
  /** Impulse magnitude on prop hit. */
  knock: number;
  /** Who fired — ignored in hit tests. */
  ignoreIds: Array<string | number>;
}

let nextId = 1;
const active: WorldProjectile[] = [];

export function clearWorldProjectiles(): void {
  active.length = 0;
}

export function listWorldProjectiles(): readonly WorldProjectile[] {
  return active;
}

export function propBodiesToTargets(
  bodies: RapierRigidBody[],
  radius = 0.55,
): SphereTarget[] {
  const out: SphereTarget[] = [];
  for (let i = 0; i < bodies.length; i++) {
    try {
      const t = bodies[i]!.translation();
      out.push({
        id: i,
        center: { x: t.x, y: t.y, z: t.z },
        radius,
      });
    } catch {
      /* body freed */
    }
  }
  return out;
}

/**
 * Fire from weapon ballistics profile.
 * - hitscan: immediate first-hit (returns hit body index or null)
 * - projectile: spawns a tickable orb
 * - none: no-op
 */
export function fireWeaponBallistics(opts: {
  apiWeaponId: string | null | undefined;
  body: RayVec3;
  faceYaw: number;
  /** Optional aim point (soft-lock / cursor). Defaults to forward at maxRange. */
  aimPoint?: RayVec3;
  targets: SphereTarget[];
  knock?: number;
  side?: number;
}): { mode: BallisticProfile["mode"]; hitId: string | number | null; projectileId: number | null } {
  const profile = ballisticsForApiWeapon(opts.apiWeaponId);
  if (profile.mode === "none") {
    return { mode: "none", hitId: null, projectileId: null };
  }

  const origin = muzzleOrigin(opts.body, opts.faceYaw, 1.2, 0.6, opts.side ?? 0.12);
  const fx = Math.sin(opts.faceYaw);
  const fz = Math.cos(opts.faceYaw);
  const aim =
    opts.aimPoint ??
    {
      x: origin.x + fx * profile.maxRange,
      y: origin.y,
      z: origin.z + fz * profile.maxRange,
    };
  const ray = aimRayFromPoints(origin, aim, opts.faceYaw);
  const knock = opts.knock ?? (profile.mode === "hitscan" ? 7.5 : 5.5);

  if (profile.mode === "hitscan") {
    const hit = hitscan({
      ray,
      maxRange: profile.maxRange,
      targets: opts.targets,
      ignoreIds: ["player"],
    });
    return { mode: "hitscan", hitId: hit?.id ?? null, projectileId: null };
  }

  // Projectile mode.
  const cfg: ProjectileConfig = {
    speed: profile.speed ?? 24,
    gravity: profile.gravity ?? 9.81,
    radius: profile.radius ?? 0.12,
    maxAge: profile.maxAge ?? 3.5,
  };
  const state = launchProjectile(origin, ray.dir, cfg);
  const id = nextId++;
  active.push({
    id,
    state,
    cfg,
    profile,
    knock,
    ignoreIds: ["player"],
  });
  return { mode: "projectile", hitId: null, projectileId: id };
}

export interface ProjectileTickHit {
  projectileId: number;
  targetId: string | number;
  point: RayVec3;
  knock: number;
}

/**
 * Integrate projectiles; return hits this frame for impulse application.
 */
export function tickWorldProjectiles(
  dt: number,
  targets: SphereTarget[],
): ProjectileTickHit[] {
  if (dt <= 0 || active.length === 0) return [];
  const hits: ProjectileTickHit[] = [];
  for (let i = active.length - 1; i >= 0; i--) {
    const p = active[i]!;
    const result = tickProjectile(p.state, p.cfg, dt, targets, p.ignoreIds);
    if (result.hit) {
      hits.push({
        projectileId: p.id,
        targetId: result.hit.id,
        point: result.hit.point,
        knock: p.knock,
      });
      active.splice(i, 1);
      continue;
    }
    if (result.expired || !result.state.alive) {
      active.splice(i, 1);
    }
  }
  return hits;
}

/** Apply knock impulse to a prop body from a ballistics hit. */
export function applyPropHitImpulse(
  body: RapierRigidBody,
  hitPoint: RayVec3,
  knock: number,
  dirHint?: RayVec3,
): void {
  try {
    const t = body.translation();
    const mass = body.mass() || 1;
    let dx = t.x - hitPoint.x;
    let dy = 0.2;
    let dz = t.z - hitPoint.z;
    if (dirHint) {
      dx = dirHint.x;
      dy = Math.max(0.15, dirHint.y);
      dz = dirHint.z;
    }
    const len = Math.hypot(dx, dy, dz) || 1;
    body.applyImpulse(
      {
        x: (dx / len) * knock * mass,
        y: (dy / len) * knock * 0.55 * mass + 1.2 * mass,
        z: (dz / len) * knock * mass,
      },
      true,
    );
    body.wakeUp();
  } catch {
    /* freed */
  }
}
