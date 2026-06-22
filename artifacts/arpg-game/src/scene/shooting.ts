// ── Shooter core: hitscan VFX pools + recoil + ammo ──────────────────────────
//
// Framework-free singletons mirroring the grenades pool pattern. The rig (frame
// loop) drives firing/reloading; <Shooting/> renders the pools; the HUD
// subscribes to the ammo store. Nothing here touches React except the small
// useSyncExternalStore-compatible ammo store at the bottom.

import * as THREE from "three";
import { WEAPONS, WEAPONS_BY_ID } from "@workspace/character-kit";

// Practice-range floor height (the Ground mesh sits at y = 0).
export const GROUND_Y = 0;

// ── VFX pools (frame-updated by <Shooting/>, never allocated at fire time) ────

export interface Tracer {
  active: boolean;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  life: number;
}
const TRACER_LIFE = 0.07;
export const tracers: Tracer[] = Array.from({ length: 24 }, () => ({
  active: false,
  from: new THREE.Vector3(),
  to: new THREE.Vector3(),
  t: 0,
  life: TRACER_LIFE,
}));

export interface Flash {
  active: boolean;
  pos: THREE.Vector3;
  t: number;
  life: number;
}
const FLASH_LIFE = 0.06;
export const flashes: Flash[] = Array.from({ length: 12 }, () => ({
  active: false,
  pos: new THREE.Vector3(),
  t: 0,
  life: FLASH_LIFE,
}));

export interface Impact {
  active: boolean;
  pos: THREE.Vector3;
  /** Surface normal — ground impacts face +Y; flat against the floor. */
  t: number;
  life: number;
}
const IMPACT_LIFE = 1.4;
export const impacts: Impact[] = Array.from({ length: 32 }, () => ({
  active: false,
  pos: new THREE.Vector3(),
  t: 0,
  life: IMPACT_LIFE,
}));

function spawnFrom<T extends { active: boolean }>(pool: T[]): T | null {
  for (const item of pool) if (!item.active) return item;
  return pool[0] ?? null; // overwrite oldest slot under heavy spam
}

// ── Recoil (frame-read by CameraRig + the rig's weapon kick) ─────────────────
// Transient additive kick that decays back to zero each frame.
export const recoil = {
  /** Radians added to camera pitch (climb) — positive looks up. */
  camPitch: 0,
  /** Radians added to camera yaw (horizontal jitter). */
  camYaw: 0,
  /** Local +Z kickback distance for the weapon mesh (Heavy units). */
  weapon: 0,
};

const RECOIL_DECAY = 9; // higher = snappier return to center

function addRecoil(kind: "rifle" | "pistol"): void {
  const pitch = kind === "rifle" ? 0.016 : 0.01;
  const yaw = (Math.random() - 0.5) * (kind === "rifle" ? 0.012 : 0.008);
  recoil.camPitch = Math.min(0.14, recoil.camPitch + pitch);
  recoil.camYaw += yaw;
  recoil.weapon = Math.min(0.06, recoil.weapon + (kind === "rifle" ? 0.05 : 0.035));
}

/**
 * Spawn the visual + felt result of one shot: a muzzle flash at the barrel, a
 * tracer to the resolved aim point, an impact mark when the ground was hit, and
 * a recoil kick. Pure VFX — ammo accounting is separate (`consumeRound`).
 */
export function spawnShotVfx(
  muzzle: THREE.Vector3,
  impact: THREE.Vector3,
  hitGround: boolean,
  kind: "rifle" | "pistol",
): void {
  const tr = spawnFrom(tracers);
  if (tr) {
    tr.active = true;
    tr.t = 0;
    tr.from.copy(muzzle);
    tr.to.copy(impact);
  }
  const fl = spawnFrom(flashes);
  if (fl) {
    fl.active = true;
    fl.t = 0;
    fl.pos.copy(muzzle);
  }
  if (hitGround) {
    const im = spawnFrom(impacts);
    if (im) {
      im.active = true;
      im.t = 0;
      im.pos.copy(impact);
    }
  }
  addRecoil(kind);
}

// Advance all pools + decay recoil + tick the reload timer. Called once per frame.
export function updateShooting(dt: number): void {
  for (const tr of tracers) {
    if (!tr.active) continue;
    tr.t += dt;
    if (tr.t >= tr.life) tr.active = false;
  }
  for (const fl of flashes) {
    if (!fl.active) continue;
    fl.t += dt;
    if (fl.t >= fl.life) fl.active = false;
  }
  for (const im of impacts) {
    if (!im.active) continue;
    im.t += dt;
    if (im.t >= im.life) im.active = false;
  }
  const d = Math.exp(-RECOIL_DECAY * dt);
  recoil.camPitch *= d;
  recoil.camYaw *= d;
  recoil.weapon *= d;
}

// ── Ammo store (React-subscribed via useSyncExternalStore) ───────────────────

export interface AmmoState {
  /** Rounds currently in the magazine, keyed by weapon id. */
  mag: Record<string, number>;
  /** True while a reload one-shot is in progress (gates firing). */
  reloading: boolean;
}

function initialAmmo(): AmmoState {
  const mag: Record<string, number> = {};
  for (const def of WEAPONS) {
    if (def.magSize != null) mag[def.id] = def.magSize;
  }
  return { mag, reloading: false };
}

let ammo: AmmoState = initialAmmo();
const ammoListeners = new Set<() => void>();

function emitAmmo(): void {
  for (const l of ammoListeners) l();
}

export function getAmmoState(): AmmoState {
  return ammo;
}

export function subscribeAmmo(listener: () => void): () => void {
  ammoListeners.add(listener);
  return () => ammoListeners.delete(listener);
}

/** Rounds left in the given weapon's magazine (0 if not a firearm). */
export function ammoFor(id: string): number {
  return ammo.mag[id] ?? 0;
}

export function magSizeFor(id: string): number {
  return WEAPONS_BY_ID[id]?.magSize ?? 0;
}

export function isReloading(): boolean {
  return ammo.reloading;
}

/** Consume one round if available; returns true when a round was spent. */
export function consumeRound(id: string): boolean {
  const cur = ammo.mag[id] ?? 0;
  if (cur <= 0) return false;
  ammo = { ...ammo, mag: { ...ammo.mag, [id]: cur - 1 } };
  emitAmmo();
  return true;
}

/** Begin a reload (the rig drives the actual timing via the reload one-shot). */
export function beginReload(id: string): boolean {
  if (ammo.reloading) return false;
  const size = magSizeFor(id);
  if (size === 0) return false;
  if ((ammo.mag[id] ?? 0) >= size) return false; // already full
  ammo = { ...ammo, reloading: true };
  emitAmmo();
  return true;
}

/** Complete the in-flight reload — refills the magazine to capacity. */
export function finishReload(id: string): void {
  const size = magSizeFor(id);
  ammo = { mag: { ...ammo.mag, [id]: size }, reloading: false };
  emitAmmo();
}

/** Abort a reload without refilling (e.g. weapon swap / unmount). */
export function cancelReload(): void {
  if (!ammo.reloading) return;
  ammo = { ...ammo, reloading: false };
  emitAmmo();
}
