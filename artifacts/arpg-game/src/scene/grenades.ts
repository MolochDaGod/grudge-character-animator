// Grenade projectile + explosion system — framework-free pools updated once per
// frame by the <Grenades/> renderer. No Rapier in arpg-game, so projectiles use a
// plain ballistic integrator and the blast applies a decaying knockback impulse
// to the player (the only body in the scene today — enemies would read the same
// `knockback` seam once they exist).

import * as THREE from "three";
import { playerPos } from "./worldRefs";

const GRAVITY = -16;
const MAX_GRENADES = 8;
const MAX_BLASTS = 6;
const GROUND_Y = 0.09;

export const BLAST_RADIUS = 4.5;
export const BLAST_DURATION = 0.55;
const KNOCKBACK_FORCE = 11;

export interface Grenade {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  spin: number;
}

export interface Blast {
  active: boolean;
  pos: THREE.Vector3;
  /** 0..BLAST_DURATION elapsed time. */
  t: number;
}

export const grenades: Grenade[] = Array.from({ length: MAX_GRENADES }, () => ({
  active: false,
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  spin: 0,
}));

export const blasts: Blast[] = Array.from({ length: MAX_BLASTS }, () => ({
  active: false,
  pos: new THREE.Vector3(),
  t: 0,
}));

// Decaying horizontal knockback impulse (world units/s) applied + decayed by the
// rig each frame. Written here by a blast within radius of a target.
export const knockback = new THREE.Vector3();

/** Launch a grenade from `origin` with initial velocity `vel` (copied). */
export function spawnGrenade(origin: THREE.Vector3, vel: THREE.Vector3): void {
  const g = grenades.find((x) => !x.active);
  if (!g) return; // pool exhausted — drop the throw rather than alloc
  g.active = true;
  g.pos.copy(origin);
  g.vel.copy(vel);
  g.spin = 0;
}

function spawnBlast(pos: THREE.Vector3): void {
  const b = blasts.find((x) => !x.active) ?? blasts[0];
  b.active = true;
  b.pos.copy(pos);
  b.t = 0;

  // Radial knockback: shove the player away from the blast, scaled by falloff.
  const dx = playerPos.x - pos.x;
  const dz = playerPos.z - pos.z;
  const dist = Math.hypot(dx, dz);
  if (dist < BLAST_RADIUS) {
    const falloff = 1 - dist / BLAST_RADIUS;
    const inv = dist > 1e-3 ? 1 / dist : 0;
    knockback.x += dx * inv * KNOCKBACK_FORCE * falloff;
    knockback.z += dz * inv * KNOCKBACK_FORCE * falloff;
  }
}

/** Advance every active grenade + blast. Called once per frame by the renderer. */
export function updateGrenades(dt: number): void {
  for (const g of grenades) {
    if (!g.active) continue;
    g.vel.y += GRAVITY * dt;
    g.pos.addScaledVector(g.vel, dt);
    g.spin += dt * 12;
    if (g.pos.y <= GROUND_Y) {
      g.pos.y = GROUND_Y;
      g.active = false;
      spawnBlast(g.pos);
    }
  }
  for (const b of blasts) {
    if (!b.active) continue;
    b.t += dt;
    if (b.t >= BLAST_DURATION) b.active = false;
  }
}
