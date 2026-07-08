/**
 * Tab-target soft-track — invisible aim zone follows the locked target on screen.
 * Zone area scales with weapon tier/accuracy; quadratic magnet; RMB = hard lock boost.
 */
import * as THREE from "three";
import {
  WEAPONS_BY_ID,
  targetLockProfileFor,
  zoneDimsFromArea,
  type TargetLockProfile,
} from "@workspace/character-kit";
import { targets, type TargetRT } from "../scene/shooting";

const ZONE_FOLLOW_RATE = 13;
const CROSSHAIR_RATE = 11;
const ZONE_PADDING = 0.5;

const DEFAULT_LOCK_PROFILE = targetLockProfileFor(WEAPONS_BY_ID.rifle_semi!);

export const targetLock = {
  id: null as string | null,
};

export const softLock = {
  active: false,
  hardLock: false,
  mouseX: 0,
  mouseY: 0,
  crosshairX: 0,
  crosshairY: 0,
  zoneX: 0,
  zoneY: 0,
  zoneW: 0,
  zoneH: 0,
  targetScreenX: 0,
  targetScreenY: 0,
  targetVisible: false,
  accuracy: 0,
  /** 0..1 magnet pull this frame (drives crosshair ring). */
  magnetStrength: 0,
};

const _world = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _listeners = new Set<() => void>();

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function emit(): void {
  for (const l of _listeners) l();
}

export function subscribeSoftLock(listener: () => void): () => void {
  _listeners.add(listener);
  return () => _listeners.delete(listener);
}

export function getSoftLock(): typeof softLock {
  return softLock;
}

export function getTargetLockId(): string | null {
  return targetLock.id;
}

export function setRawMouse(clientX: number, clientY: number): void {
  softLock.mouseX = clientX;
  softLock.mouseY = clientY;
}

export function clearTabTarget(): void {
  if (!targetLock.id && !softLock.active) return;
  targetLock.id = null;
  softLock.active = false;
  softLock.hardLock = false;
  softLock.magnetStrength = 0;
  emit();
}

function lockProfile(weaponId: string | null): TargetLockProfile {
  if (!weaponId) return DEFAULT_LOCK_PROFILE;
  const def = WEAPONS_BY_ID[weaponId];
  return def ? targetLockProfileFor(def) : DEFAULT_LOCK_PROFILE;
}

function lockedRuntime(): TargetRT | null {
  if (!targetLock.id) return null;
  const t = targets.find((rt) => rt.def.id === targetLock.id);
  if (!t) return null;
  if (t.def.kind === "popup" && t.phase !== "up") return null;
  return t;
}

function aimWorldPoint(rt: TargetRT): THREE.Vector3 {
  const [x, y, z] = rt.livePos;
  const [, hy] = rt.def.half;
  const lift = rt.def.kind === "popup" ? hy * 0.55 : hy * 0.15;
  return _world.set(x, y + lift, z);
}

function projectToClient(
  camera: THREE.Camera,
  world: THREE.Vector3,
  rect: DOMRect,
): { x: number; y: number; visible: boolean } {
  _proj.copy(world).project(camera);
  const visible = _proj.z > -1 && _proj.z < 1;
  return {
    x: (_proj.x * 0.5 + 0.5) * rect.width + rect.left,
    y: (-_proj.y * 0.5 + 0.5) * rect.height + rect.top,
    visible,
  };
}

function desiredZoneForTarget(
  screenX: number,
  screenY: number,
  rect: DOMRect,
  zoneW: number,
  zoneH: number,
): { left: number; top: number; w: number; h: number } {
  const left = clamp(screenX - zoneW / 2, rect.left, rect.left + rect.width - zoneW);
  const top = clamp(screenY - zoneH / 2, rect.top, rect.top + rect.height - zoneH);
  return { left, top, w: zoneW, h: zoneH };
}

function applyZone(left: number, top: number, w: number, h: number): void {
  softLock.zoneX = left;
  softLock.zoneY = top;
  softLock.zoneW = w;
  softLock.zoneH = h;
}

function isInsideZone(px: number, py: number): boolean {
  return (
    px >= softLock.zoneX + ZONE_PADDING &&
    px <= softLock.zoneX + softLock.zoneW - ZONE_PADDING &&
    py >= softLock.zoneY + ZONE_PADDING &&
    py <= softLock.zoneY + softLock.zoneH - ZONE_PADDING
  );
}

/** Quadratic magnet toward target (demo parity); RMB applies hardMagnetBoost. */
function applyMagnet(
  desiredX: number,
  desiredY: number,
  targetX: number,
  targetY: number,
  mouseX: number,
  mouseY: number,
  prof: TargetLockProfile,
  hard: boolean,
): { x: number; y: number; strength: number } {
  if (!isInsideZone(mouseX, mouseY)) {
    return { x: desiredX, y: desiredY, strength: 0 };
  }
  const dx = targetX - desiredX;
  const dy = targetY - desiredY;
  const dist = Math.hypot(dx, dy);
  const radius = prof.magnetRadiusPx;
  if (dist > radius) {
    return { x: desiredX, y: desiredY, strength: 0 };
  }
  const t = 1 - dist / radius;
  let s = t * t;
  if (hard) s = clamp(s * prof.hardMagnetBoost, 0, 1);
  return {
    x: desiredX + dx * s,
    y: desiredY + dy * s,
    strength: s,
  };
}

/** Cycle tab target — nearest on-screen hittable target from screen center, then next. */
export function cycleTabTarget(
  camera: THREE.Camera,
  rect: DOMRect,
  weaponId: string | null,
): void {
  type Cand = { id: string; dist: number; x: number; y: number };
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const cands: Cand[] = [];
  const prof = lockProfile(weaponId);
  const { w, h } = zoneDimsFromArea(rect.width, rect.height, prof.softAreaFrac);

  for (const rt of targets) {
    if (rt.def.kind === "popup" && rt.phase !== "up") continue;
    const world = aimWorldPoint(rt);
    const { x, y, visible } = projectToClient(camera, world, rect);
    if (!visible) continue;
    if (x < rect.left || x > rect.left + rect.width) continue;
    if (y < rect.top || y > rect.top + rect.height) continue;
    cands.push({ id: rt.def.id, dist: Math.hypot(x - cx, y - cy), x, y });
  }

  cands.sort((a, b) => a.dist - b.dist);
  if (cands.length === 0) {
    clearTabTarget();
    return;
  }

  const cur = targetLock.id;
  let next = cands[0]!.id;
  if (cur) {
    const idx = cands.findIndex((c) => c.id === cur);
    if (idx >= 0) next = cands[(idx + 1) % cands.length]!.id;
  }

  targetLock.id = next;
  const pick = cands.find((c) => c.id === next)!;
  const d = desiredZoneForTarget(pick.x, pick.y, rect, w, h);
  applyZone(d.left, d.top, d.w, d.h);
  softLock.crosshairX = clamp(softLock.mouseX, softLock.zoneX, softLock.zoneX + softLock.zoneW);
  softLock.crosshairY = clamp(softLock.mouseY, softLock.zoneY, softLock.zoneY + softLock.zoneH);
  softLock.accuracy = prof.accuracy;
  softLock.active = true;
  softLock.hardLock = false;
  softLock.magnetStrength = 0;
  emit();
}

export function lockedTargetWorld(): THREE.Vector3 | null {
  const rt = lockedRuntime();
  return rt ? aimWorldPoint(rt).clone() : null;
}

/** Per-frame invisible zone soft-track + crosshair magnet. */
export function updateSoftLock(
  dt: number,
  camera: THREE.Camera,
  rect: DOMRect,
  aiming: boolean,
  weaponId: string | null,
): void {
  const rt = lockedRuntime();
  if (!rt) {
    if (softLock.active || targetLock.id) clearTabTarget();
    return;
  }

  const prof = lockProfile(weaponId);
  const hard = aiming;
  softLock.hardLock = hard;
  softLock.accuracy = prof.accuracy;

  const world = aimWorldPoint(rt);
  const { x: screenX, y: screenY, visible } = projectToClient(camera, world, rect);
  softLock.targetScreenX = screenX;
  softLock.targetScreenY = screenY;
  softLock.targetVisible = visible;

  const areaFrac = hard ? prof.hardAreaFrac : prof.softAreaFrac;
  const targetDims = zoneDimsFromArea(rect.width, rect.height, areaFrac);
  const desired = desiredZoneForTarget(screenX, screenY, rect, targetDims.w, targetDims.h);

  const zoneK = 1 - Math.exp(-ZONE_FOLLOW_RATE * dt);
  if (!softLock.active) {
    applyZone(desired.left, desired.top, desired.w, desired.h);
    softLock.crosshairX = screenX;
    softLock.crosshairY = screenY;
  } else {
    const nextW = softLock.zoneW + (desired.w - softLock.zoneW) * zoneK;
    const nextH = softLock.zoneH + (desired.h - softLock.zoneH) * zoneK;
    const safeLeft = clamp(
      softLock.zoneX + (desired.left - softLock.zoneX) * zoneK,
      rect.left,
      rect.left + rect.width - nextW,
    );
    const safeTop = clamp(
      softLock.zoneY + (desired.top - softLock.zoneY) * zoneK,
      rect.top,
      rect.top + rect.height - nextH,
    );
    applyZone(safeLeft, safeTop, nextW, nextH);
  }

  const mouseX = softLock.mouseX;
  const mouseY = softLock.mouseY;

  let desiredX = clamp(mouseX, softLock.zoneX, softLock.zoneX + softLock.zoneW);
  let desiredY = clamp(mouseY, softLock.zoneY, softLock.zoneY + softLock.zoneH);

  const magnet = applyMagnet(desiredX, desiredY, screenX, screenY, mouseX, mouseY, prof, hard);
  desiredX = magnet.x;
  desiredY = magnet.y;
  softLock.magnetStrength = magnet.strength;

  if (hard) {
    const pullK = 1 - Math.exp(-12 * dt);
    desiredX += (screenX - desiredX) * pullK;
    desiredY += (screenY - desiredY) * pullK;
    softLock.magnetStrength = Math.max(softLock.magnetStrength, pullK);
  }

  const chK = 1 - Math.exp(-CROSSHAIR_RATE * dt);
  softLock.crosshairX += (desiredX - softLock.crosshairX) * chK;
  softLock.crosshairY += (desiredY - softLock.crosshairY) * chK;
  softLock.crosshairX = clamp(softLock.crosshairX, softLock.zoneX, softLock.zoneX + softLock.zoneW);
  softLock.crosshairY = clamp(softLock.crosshairY, softLock.zoneY, softLock.zoneY + softLock.zoneH);

  softLock.active = true;
}

export function hardLockCameraAssistRate(
  aiming: boolean,
  weaponId: string | null,
): number {
  if (!aiming || !targetLock.id) return 0;
  return lockProfile(weaponId).cameraAssistRate;
}

export function softLockAimPx(rect: DOMRect): { px: number; py: number; ndcX: number; ndcY: number } {
  const px = softLock.crosshairX;
  const py = softLock.crosshairY;
  return {
    px,
    py,
    ndcX: ((px - rect.left) / rect.width) * 2 - 1,
    ndcY: -(((py - rect.top) / rect.height) * 2 - 1),
  };
}