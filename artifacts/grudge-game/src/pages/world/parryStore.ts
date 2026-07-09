import type { RapierRigidBody } from "@react-three/rapier";
import {
  blockWindowOpen,
  CLASH_PHYSICS,
  PARRY_ARMED_MS,
  PARRY_STUN_DURATION_S,
  type ClashKind,
  type ParryStyle,
  parryWindowOpen,
  SHADOW_LUNGE,
} from "@workspace/game-content";
import { applyPlayerImpulse, blockHold, playerPos, pulseHitMarker } from "./worldStore";

export const parry = {
  token: 0,
  style: "weapon" as ParryStyle,
  /** Monotonic ms timestamp — parry pose armed until this instant. */
  armedUntil: 0,
};

const parryListeners = new Set<() => void>();

export function subscribeParry(onStoreChange: () => void): () => void {
  parryListeners.add(onStoreChange);
  return () => parryListeners.delete(onStoreChange);
}

function bumpParry(): void {
  for (const fn of parryListeners) fn();
}

export function requestParry(style: ParryStyle): void {
  parry.style = style;
  parry.armedUntil = performance.now() + PARRY_ARMED_MS;
  parry.token++;
  bumpParry();
}

export function isParryArmed(now = performance.now()): boolean {
  return now < parry.armedUntil;
}

/** VFX burst at the parry contact point. */
export const parryVfx = {
  token: 0,
  x: 0,
  y: 1.1,
  z: 0,
  style: "weapon" as ParryStyle,
  success: false,
};

export function fireParryVfx(
  style: ParryStyle,
  success: boolean,
  at?: { x: number; y: number; z: number },
): void {
  parryVfx.style = style;
  parryVfx.success = success;
  parryVfx.x = at?.x ?? playerPos.x;
  parryVfx.y = (at?.y ?? playerPos.y) + 1.1;
  parryVfx.z = at?.z ?? playerPos.z;
  parryVfx.token++;
}

/** Anime clash event — sparks + blink + bounce at the contact point. */
export const clashVfx = {
  token: 0,
  kind: "parry" as ClashKind,
  x: 0,
  y: 1.1,
  z: 0,
  /** Unit normal pointing from player → attacker (bounce axis). */
  nx: 0,
  nz: 1,
  power: 1,
};

export function fireClashVfx(
  kind: ClashKind,
  at: { x: number; y: number; z: number },
  nx: number,
  nz: number,
  power = 1,
): void {
  clashVfx.kind = kind;
  clashVfx.x = at.x;
  clashVfx.y = at.y;
  clashVfx.z = at.z;
  const len = Math.hypot(nx, nz) || 1;
  clashVfx.nx = nx / len;
  clashVfx.nz = nz / len;
  clashVfx.power = power;
  clashVfx.token++;
}

/** Material blink on both clash participants until this timestamp (ms). */
export const clashBlink = {
  playerUntil: 0,
  /** Per-dummy blink keyed by training id. */
  dummies: new Map<number, number>(),
  token: 0,
};

function armClashBlink(dummyId: number, now: number): void {
  const until = now + CLASH_PHYSICS.blinkDurationS * 1000;
  clashBlink.playerUntil = until;
  clashBlink.dummies.set(dummyId, until);
  clashBlink.token++;
}

export function isPlayerClashBlink(now = performance.now()): boolean {
  return now < clashBlink.playerUntil;
}

export function isDummyClashBlink(id: number, now = performance.now()): boolean {
  const u = clashBlink.dummies.get(id);
  return u !== undefined && now < u;
}

/** Squash pulse 0..1 for transform bounce (peaks mid-blink). */
export function clashBlinkPulse(id: "player" | number, now = performance.now()): number {
  const until = id === "player" ? clashBlink.playerUntil : clashBlink.dummies.get(id) ?? 0;
  if (now >= until) return 0;
  const left = (until - now) / (CLASH_PHYSICS.blinkDurationS * 1000);
  const t = 1 - left;
  return Math.sin(t * Math.PI) * CLASH_PHYSICS.clashSquash;
}

/** Per-dummy attack + stun state (training targets). */
export interface DummyCombatState {
  attackElapsed: number;
  attacking: boolean;
  stunUntil: number;
  lastAttackStart: number;
}

const dummyCombat = new Map<number, DummyCombatState>();
const dummyBodies = new Map<number, RapierRigidBody>();

export function registerDummyBody(id: number, body: RapierRigidBody): void {
  dummyBodies.set(id, body);
}

export function unregisterDummyBody(id: number): void {
  dummyBodies.delete(id);
  clashBlink.dummies.delete(id);
}

export function getDummyBody(id: number): RapierRigidBody | undefined {
  return dummyBodies.get(id);
}

/** All registered training dummy ids (for spear-grab hit tests). */
export function listDummyIds(): number[] {
  return [...dummyBodies.keys()];
}

export function getDummyCombat(id: number): DummyCombatState {
  let s = dummyCombat.get(id);
  if (!s) {
    s = { attackElapsed: -1, attacking: false, stunUntil: 0, lastAttackStart: 0 };
    dummyCombat.set(id, s);
  }
  return s;
}

export function startDummyAttack(id: number, now = performance.now()): void {
  const s = getDummyCombat(id);
  s.attacking = true;
  s.attackElapsed = 0;
  s.lastAttackStart = now;
}

export function stunDummy(id: number, durationS = PARRY_STUN_DURATION_S, now = performance.now()): void {
  const s = getDummyCombat(id);
  s.stunUntil = now + durationS * 1000;
  s.attacking = false;
  s.attackElapsed = -1;
}

export function isDummyStunned(id: number, now = performance.now()): boolean {
  return getDummyCombat(id).stunUntil > now;
}

/**
 * True if any training dummy within `radius` of (x,z) is currently stunned.
 * Used to pick the ~2.33s finisher attack on grounded light attacks.
 */
export function isStunnedEnemyNearby(
  x: number,
  z: number,
  radius = 3.6,
  now = performance.now(),
): boolean {
  const r2 = radius * radius;
  for (const id of listDummyIds()) {
    if (!isDummyStunned(id, now)) continue;
    const body = getDummyBody(id);
    if (!body) continue;
    try {
      const t = body.translation();
      const dx = t.x - x;
      const dz = t.z - z;
      if (dx * dx + dz * dz <= r2) return true;
    } catch {
      /* body gone */
    }
  }
  return false;
}

export function tickDummyCombat(id: number, delta: number, now = performance.now()): void {
  const s = getDummyCombat(id);
  if (s.stunUntil > now) {
    s.attacking = false;
    s.attackElapsed = -1;
    return;
  }
  if (!s.attacking) return;
  s.attackElapsed += delta;
  const total = SHADOW_LUNGE.windup + SHADOW_LUNGE.active + SHADOW_LUNGE.recovery;
  if (s.attackElapsed >= total) {
    s.attacking = false;
    s.attackElapsed = -1;
  }
}

function resolveClashDirection(dummyX: number, dummyZ: number): { nx: number; nz: number; cx: number; cy: number; cz: number } {
  const dx = dummyX - playerPos.x;
  const dz = dummyZ - playerPos.z;
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;
  return {
    nx,
    nz,
    cx: playerPos.x + nx * 0.9,
    cy: playerPos.y + 1.1,
    cz: playerPos.z + nz * 0.9,
  };
}

/** Apply anime bounce impulses to player + attacker on a successful clash. */
function applyClashBounce(
  id: number,
  kind: "parry" | "block",
  contact: { x: number; y: number; z: number },
  nx: number,
  nz: number,
  now: number,
): void {
  const body = dummyBodies.get(id);
  const mass = body?.mass() || 1.2;
  const isParry = kind === "parry";
  const playerKnock = isParry ? CLASH_PHYSICS.parryPlayerBounce : CLASH_PHYSICS.blockPlayerBounce;
  const atkKnock = isParry ? CLASH_PHYSICS.parryAttackerBounce : CLASH_PHYSICS.blockAttackerBounce;
  const up = CLASH_PHYSICS.clashUpBias;

  applyPlayerImpulse(-nx * playerKnock, up * 0.6, -nz * playerKnock);

  if (body) {
    body.wakeUp();
    body.applyImpulse({ x: nx * atkKnock * mass, y: up * mass, z: nz * atkKnock * mass }, true);
  }

  armClashBlink(id, now);
  fireClashVfx(kind, contact, nx, nz, isParry ? 1 : 0.65);
}

function finishDefense(
  id: number,
  kind: "parry" | "block",
  style: ParryStyle,
  contact: { x: number; y: number; z: number },
  dummyX: number,
  dummyZ: number,
  now: number,
): void {
  const { nx, nz, cx, cy, cz } = resolveClashDirection(dummyX, dummyZ);
  const stunS = kind === "parry" ? PARRY_STUN_DURATION_S : CLASH_PHYSICS.blockStunDurationS;
  stunDummy(id, stunS, now);
  if (kind === "parry") parry.armedUntil = 0;
  applyClashBounce(id, kind, { x: cx, y: cy, z: cz }, nx, nz, now);
  fireParryVfx(style, true, contact);
  pulseHitMarker();
}

/**
 * Called each frame while a dummy is attacking. Returns true when the player's
 * parry armed window overlaps the attack parry phase.
 */
export function tryResolveParryOnDummy(
  id: number,
  contact?: { x: number; y: number; z: number },
  now = performance.now(),
): boolean {
  const s = getDummyCombat(id);
  if (!s.attacking || s.attackElapsed < 0) return false;
  if (!parryWindowOpen(s.attackElapsed, isParryArmed(now))) return false;
  const body = dummyBodies.get(id);
  const t = body?.translation();
  finishDefense(
    id,
    "parry",
    parry.style,
    contact ?? { x: playerPos.x, y: playerPos.y + 1, z: playerPos.z },
    t?.x ?? playerPos.x,
    t?.z ?? playerPos.z,
    now,
  );
  return true;
}

/** Sustained block (hold) — wider window, weaker bounce, shorter stun. */
export function tryResolveBlockOnDummy(
  id: number,
  contact?: { x: number; y: number; z: number },
  now = performance.now(),
): boolean {
  if (!blockHold.active) return false;
  const s = getDummyCombat(id);
  if (!s.attacking || s.attackElapsed < 0) return false;
  if (!blockWindowOpen(s.attackElapsed, true)) return false;
  const body = dummyBodies.get(id);
  const t = body?.translation();
  finishDefense(
    id,
    "block",
    parry.style,
    contact ?? { x: playerPos.x, y: playerPos.y + 1, z: playerPos.z },
    t?.x ?? playerPos.x,
    t?.z ?? playerPos.z,
    now,
  );
  return true;
}

/** Wall or ground slam after knockback — extra VFX + bonus impulse into surface. */
export function fireEnvironmentalImpact(
  id: number,
  kind: "wall" | "ground",
  at: { x: number; y: number; z: number },
  power: number,
  wallNx?: number,
  wallNz?: number,
  now = performance.now(),
): void {
  const body = dummyBodies.get(id);
  if (body) {
    body.wakeUp();
    const mass = body.mass() || 1.2;
    if (kind === "wall" && wallNx !== undefined && wallNz !== undefined) {
      body.applyImpulse(
        { x: -wallNx * CLASH_PHYSICS.wallImpactBonus * mass * power, y: 0.4 * mass, z: -wallNz * CLASH_PHYSICS.wallImpactBonus * mass * power },
        true,
      );
    } else if (kind === "ground") {
      const lv = body.linvel();
      body.setLinvel({ x: lv.x * 0.3, y: Math.min(lv.y, -1), z: lv.z * 0.3 }, true);
    }
  }
  armClashBlink(id, now);
  fireClashVfx(kind, at, wallNx ?? 0, wallNz ?? 1, power);
}

export function dummyStunTilt(id: number, now = performance.now()): number {
  const s = getDummyCombat(id);
  if (s.stunUntil <= now) return 0;
  const left = (s.stunUntil - now) / 1000;
  const t = 1 - left / PARRY_STUN_DURATION_S;
  const wobble = Math.sin(t * Math.PI * 6) * 0.04 * Math.min(1, left);
  return -0.22 * Math.min(1, left / 0.35) + wobble;
}

export function dummyAttackLungeT(id: number): number {
  const s = getDummyCombat(id);
  if (!s.attacking || s.attackElapsed < 0) return 0;
  const { windup, active } = SHADOW_LUNGE;
  const e = s.attackElapsed;
  if (e < windup * 0.7) return 0;
  if (e < windup) return (e - windup * 0.7) / (windup * 0.3);
  if (e < windup + active) return 1;
  return Math.max(0, 1 - (e - windup - active) / 0.25);
}