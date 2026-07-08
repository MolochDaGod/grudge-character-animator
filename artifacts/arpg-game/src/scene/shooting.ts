// ── Shooter core: hitscan VFX pools + recoil + ammo ──────────────────────────
//
// Framework-free singletons mirroring the grenades pool pattern. The rig (frame
// loop) drives firing/reloading; <Shooting/> renders the pools; the HUD
// subscribes to the ammo store. Nothing here touches React except the small
// useSyncExternalStore-compatible ammo store at the bottom.

import * as THREE from "three";
import {
  WEAPONS,
  WEAPONS_BY_ID,
  shakeProfileFor,
  type WeaponKind,
} from "@workspace/character-kit";
import {
  popupHitScore,
  plateHitScore,
  rayAabbT,
  streakMultiplier,
  type HitZone,
  type TargetSpec,
  type Vec3,
} from "../controller/aimMath";
import { recoilKick, stepProjectile } from "../controller/ballistics";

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

// Hit sparks: a 3D burst at the exact strike point on a target (unlike `impacts`,
// which are flat on the floor). Bright, short-lived, expands while fading.
export interface Spark {
  active: boolean;
  pos: THREE.Vector3;
  t: number;
  life: number;
}
const SPARK_LIFE = 0.24;
export const sparks: Spark[] = Array.from({ length: 16 }, () => ({
  active: false,
  pos: new THREE.Vector3(),
  t: 0,
  life: SPARK_LIFE,
}));

// Black-powder smoke: the flintlock's signature. A cluster of soft puffs that
// expand, drift forward+up off the muzzle, and fade over a longer life than the
// sharp flash. Pistol-only (rifle keeps the clean flash/tracer look).
export interface Smoke {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  t: number;
  life: number;
  /** Base radius at spawn; grows over life. */
  size: number;
  /** 0..1 grey jitter so the cluster isn't a flat single tone. */
  shade: number;
}
const SMOKE_LIFE = 0.85;
export const smokes: Smoke[] = Array.from({ length: 30 }, () => ({
  active: false,
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  t: 0,
  life: SMOKE_LIFE,
  size: 0.25,
  shade: 1,
}));

function spawnFrom<T extends { active: boolean }>(pool: T[]): T | null {
  for (const item of pool) if (!item.active) return item;
  return pool[0] ?? null; // overwrite oldest slot under heavy spam
}

const _smokeDir = new THREE.Vector3();

/**
 * Spawn a black-powder muzzle-smoke burst: a small cluster of soft puffs at the
 * muzzle that drift forward (along `aim`) and up while expanding + fading. Pure
 * VFX — driven off the same muzzle world-position seam as the flash/tracer.
 */
export function spawnSmoke(muzzle: THREE.Vector3, aim: THREE.Vector3): void {
  // Flatten the aim onto the horizontal so puffs roll forward off the barrel
  // rather than diving into the floor or shooting at the sky.
  _smokeDir.set(aim.x, 0, aim.z);
  if (_smokeDir.lengthSq() < 1e-6) _smokeDir.set(0, 0, 1);
  _smokeDir.normalize();
  const PUFF_COUNT = 6;
  for (let n = 0; n < PUFF_COUNT; n++) {
    const sm = spawnFrom(smokes);
    if (!sm) break;
    sm.active = true;
    sm.t = 0;
    sm.life = SMOKE_LIFE * (0.8 + Math.random() * 0.5);
    sm.pos.copy(muzzle);
    sm.pos.x += (Math.random() - 0.5) * 0.12;
    sm.pos.y += (Math.random() - 0.5) * 0.12;
    sm.pos.z += (Math.random() - 0.5) * 0.12;
    // Forward roll-off + buoyant rise + a little lateral spread per puff.
    sm.vel.set(
      _smokeDir.x * 0.9 + (Math.random() - 0.5) * 0.7,
      0.45 + Math.random() * 0.45,
      _smokeDir.z * 0.9 + (Math.random() - 0.5) * 0.7,
    );
    sm.size = 0.2 + Math.random() * 0.14;
    sm.shade = 0.82 + Math.random() * 0.18;
  }
}

/** Spawn a 3D hit spark at a world point (target strikes). Pure VFX. */
export function spawnSpark(pos: THREE.Vector3): void {
  const sp = spawnFrom(sparks);
  if (sp) {
    sp.active = true;
    sp.t = 0;
    sp.pos.copy(pos);
  }
}

// ── Projectiles (rpg / bow): arc under gravity, resolve hit on landing ───────
// Unlike hitscan weapons, projectile rounds are live bodies integrated each
// frame. They don't count a shot at fire-time; the hit/miss is resolved when the
// body lands (on a target, the ground, or after its safety life elapses), then
// it feeds the same registerShotFired/registerHit scoring seam.
export interface Projectile {
  active: boolean;
  /** Current world position (advanced each frame). */
  pos: THREE.Vector3;
  /** Previous-frame position — the swept segment tested for hits. */
  prev: THREE.Vector3;
  vel: THREE.Vector3;
  /** Arc strength (negative). bow drops harder than the flatter rpg. */
  gravity: number;
  /** Visual roll (radians) for the arrow/rocket mesh. */
  spin: number;
  /** rpg detonates with a big spark cluster + scorch; bow just thuds. */
  blast: boolean;
  /** Seconds aloft; recycles the slot on a clean long miss. */
  life: number;
}
const PROJECTILE_MAX_LIFE = 6;
export const projectiles: Projectile[] = Array.from({ length: 12 }, () => ({
  active: false,
  pos: new THREE.Vector3(),
  prev: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  gravity: -9,
  spin: 0,
  blast: false,
  life: 0,
}));

/** Launch a projectile from `origin` along unit `dir` at `speed` (units/s). */
export function spawnProjectile(
  origin: THREE.Vector3,
  dir: THREE.Vector3,
  speed: number,
  gravity: number,
  blast: boolean,
): void {
  const p = spawnFrom(projectiles);
  if (!p) return;
  p.active = true;
  p.pos.copy(origin);
  p.prev.copy(origin);
  p.vel.copy(dir).multiplyScalar(speed);
  p.gravity = gravity;
  p.spin = 0;
  p.blast = blast;
  p.life = 0;
}

const _projState = {
  pos: { x: 0, y: 0, z: 0 },
  vel: { x: 0, y: 0, z: 0 },
};
const _segDir = { x: 0, y: 0, z: 0 };
const _hitPoint = new THREE.Vector3();

// Resolve a landed projectile: spark/scorch VFX + scoring, then recycle. `point`
// is the world strike position; `targetId` is the struck target (null = ground /
// long miss). rpg blasts spray extra sparks + a scorch for a heavier impact.
function landProjectile(
  p: Projectile,
  point: THREE.Vector3,
  targetId: string | null,
): void {
  p.active = false;
  spawnSpark(point);
  if (p.blast) {
    spawnImpactMark(point);
    spawnSpark(point);
  } else if (targetId == null) {
    spawnImpactMark(point);
  }
  registerShotFired(targetId != null);
  if (targetId != null) registerHit(targetId, { x: point.x, y: point.y, z: point.z });
}

// Advance every active projectile one step + resolve any landing this frame.
function updateProjectiles(dt: number): void {
  for (const p of projectiles) {
    if (!p.active) continue;
    p.life += dt;
    p.spin += dt * 14;
    p.prev.copy(p.pos);
    _projState.pos.x = p.pos.x;
    _projState.pos.y = p.pos.y;
    _projState.pos.z = p.pos.z;
    _projState.vel.x = p.vel.x;
    _projState.vel.y = p.vel.y;
    _projState.vel.z = p.vel.z;
    const next = stepProjectile(_projState, dt, p.gravity);
    p.pos.set(next.pos.x, next.pos.y, next.pos.z);
    p.vel.set(next.vel.x, next.vel.y, next.vel.z);

    // Sweep the prev→pos segment against targets + the ground; resolve nearest.
    const segLen = Math.hypot(
      p.pos.x - p.prev.x,
      p.pos.y - p.prev.y,
      p.pos.z - p.prev.z,
    );
    if (segLen > 1e-6) {
      const inv = 1 / segLen;
      _segDir.x = (p.pos.x - p.prev.x) * inv;
      _segDir.y = (p.pos.y - p.prev.y) * inv;
      _segDir.z = (p.pos.z - p.prev.z) * inv;
      let bestT = Infinity;
      let hitId: string | null = null;
      for (const tgt of getHittableTargets()) {
        const t = rayAabbT(p.prev, _segDir, tgt.min, tgt.max);
        if (t != null && t <= segLen && t < bestT) {
          bestT = t;
          hitId = tgt.id;
        }
      }
      let groundT = Infinity;
      if (p.prev.y > GROUND_Y && p.pos.y <= GROUND_Y) {
        const denom = p.prev.y - p.pos.y;
        groundT = denom > 1e-6 ? ((p.prev.y - GROUND_Y) / denom) * segLen : 0;
      }
      if (hitId != null && bestT <= groundT) {
        _hitPoint.set(
          p.prev.x + _segDir.x * bestT,
          p.prev.y + _segDir.y * bestT,
          p.prev.z + _segDir.z * bestT,
        );
        landProjectile(p, _hitPoint, hitId);
        continue;
      }
      if (groundT < Infinity) {
        _hitPoint.set(
          p.prev.x + _segDir.x * groundT,
          GROUND_Y,
          p.prev.z + _segDir.z * groundT,
        );
        landProjectile(p, _hitPoint, null);
        continue;
      }
    }
    // No landing this frame — recycle as a clean miss once the life cap elapses.
    if (p.life >= PROJECTILE_MAX_LIFE) {
      p.active = false;
      registerShotFired(false);
    }
  }
}

// ── Practice targets ─────────────────────────────────────────────────────────
// Two flavours down-range: "static" plates that ping + flash but stay put, and
// "popup" boards that knock flat when hit and auto-raise after a beat. The hit
// box is an axis-aligned box centered on `pos`; `<Targets/>` reads the runtime
// state each frame to drive the knockdown/raise animation + hit flash.

export type TargetKind = "static" | "popup";

// A back-and-forth slide path for a moving target. The live center oscillates
// `amplitude` world units about `def.pos` along one horizontal axis, completing
// `speed` full cycles per second. `phase` desyncs sliders so they don't all
// swing together. Pure data — `targetCenterAt` turns it into a live position.
export interface TargetMotion {
  /** Horizontal slide axis (world). Side-to-side = "x". */
  axis: "x" | "z";
  /** Peak offset from `def.pos` along `axis` (world units). */
  amplitude: number;
  /** Full oscillations per second. */
  speed: number;
  /** Phase offset in radians (defaults to 0). */
  phase?: number;
}

export interface TargetDef {
  id: string;
  kind: TargetKind;
  /** World center of the hit box (and visual) at rest / motion midpoint. */
  pos: [number, number, number];
  /** Half-extents of the axis-aligned hit box. */
  half: [number, number, number];
  /** Optional slide path — when present the target tracks across the lane. */
  motion?: TargetMotion;
}

// Down-range is −Z (the start camera sits at +Z looking toward the origin). A
// near pair of pop-ups flanks two rows of static plates, with a far pop-up row.
// Sliding pop-ups drill lead/tracking aim; a tight long-range cluster sits far
// down-range to test precision.
export const TARGET_DEFS: readonly TargetDef[] = [
  { id: "s1", kind: "static", pos: [-5, 1.4, -10], half: [0.62, 0.62, 0.14] },
  { id: "s2", kind: "static", pos: [0, 1.5, -11], half: [0.62, 0.62, 0.14] },
  { id: "s3", kind: "static", pos: [5, 1.4, -10], half: [0.62, 0.62, 0.14] },
  { id: "p1", kind: "popup", pos: [-8, 0.85, -7], half: [0.45, 0.75, 0.14] },
  { id: "p2", kind: "popup", pos: [8, 0.85, -7], half: [0.45, 0.75, 0.14] },
  { id: "p3", kind: "popup", pos: [-3, 0.85, -16], half: [0.45, 0.75, 0.14] },
  { id: "p4", kind: "popup", pos: [3, 0.85, -16], half: [0.45, 0.75, 0.14] },
  // Sliding pop-ups: track them across the lane (lead/tracking practice).
  {
    id: "m1",
    kind: "popup",
    pos: [0, 0.85, -13],
    half: [0.45, 0.75, 0.14],
    motion: { axis: "x", amplitude: 6, speed: 0.28 },
  },
  {
    id: "m2",
    kind: "popup",
    pos: [0, 0.85, -20],
    half: [0.45, 0.75, 0.14],
    motion: { axis: "x", amplitude: 7, speed: 0.2, phase: Math.PI },
  },
  // Long-range precision cluster: smaller plates placed much farther at −Z.
  { id: "f1", kind: "static", pos: [-2.2, 1.5, -30], half: [0.4, 0.4, 0.12] },
  { id: "f2", kind: "static", pos: [0, 1.75, -32], half: [0.4, 0.4, 0.12] },
  { id: "f3", kind: "static", pos: [2.2, 1.5, -30], half: [0.4, 0.4, 0.12] },
];

// Live world center of a target at range time `time` (seconds). Static targets
// return `def.pos`; moving targets slide along their motion axis. Pure — shared
// by the runtime (per-frame), the hit-box builder, and the headless harness.
export function targetCenterAt(
  def: TargetDef,
  time: number,
): [number, number, number] {
  const [x, y, z] = def.pos;
  if (!def.motion) return [x, y, z];
  const { axis, amplitude, speed, phase = 0 } = def.motion;
  const o = amplitude * Math.sin(2 * Math.PI * speed * time + phase);
  return axis === "x" ? [x + o, y, z] : [x, y, z + o];
}

// Axis-aligned hit box of a target at range time `time` (the live center ±half).
export function targetAabbAt(def: TargetDef, time: number): TargetSpec {
  const [x, y, z] = targetCenterAt(def, time);
  const [hx, hy, hz] = def.half;
  return {
    id: def.id,
    min: { x: x - hx, y: y - hy, z: z - hz },
    max: { x: x + hx, y: y + hy, z: z + hz },
  };
}

// Pop-up timing (seconds): knock flat, lie down, then raise back up.
const KNOCK_DUR = 0.32;
const DOWN_TIME = 2.4;
const RAISE_DUR = 0.5;
const HIT_FLASH_TIME = 0.3; // visual ping decay for both kinds

export type TargetPhase = "up" | "falling" | "down" | "rising";

export interface TargetRT {
  def: TargetDef;
  phase: TargetPhase;
  phaseT: number;
  /** 1 → 0 ping when freshly struck (drives emissive flash + scale punch). */
  hitFlash: number;
  /** Live world center this frame — equals `def.pos` unless the target slides. */
  livePos: [number, number, number];
}

export const targets: TargetRT[] = TARGET_DEFS.map((def) => ({
  def,
  phase: "up",
  phaseT: 0,
  hitFlash: 0,
  livePos: [...def.pos] as [number, number, number],
}));

const targetById = new Map(targets.map((t) => [t.def.id, t]));

// Range clock (seconds) driving slider motion. Advanced by updateShooting; reset
// by resetRange so respawned moving targets re-sync to their start phase.
let rangeTime = 0;

// Hit boxes currently exposed to the hitscan resolver: static plates always, and
// pop-ups only while standing ("up"). Built fresh each shot from the LIVE center
// so a moving target's hit box tracks where it's actually drawn.
export function getHittableTargets(): TargetSpec[] {
  const out: TargetSpec[] = [];
  for (const t of targets) {
    if (t.def.kind === "popup" && t.phase !== "up") continue;
    const [x, y, z] = t.livePos;
    const [hx, hy, hz] = t.def.half;
    out.push({
      id: t.def.id,
      min: { x: x - hx, y: y - hy, z: z - hz },
      max: { x: x + hx, y: y + hy, z: z + hz },
    });
  }
  return out;
}

// ── Range stats + scoring + timed challenge — React-subscribed ───────────────
// `free` = open practice (score accrues, no clock); `timed` = a countdown run
// scored against a persisted best for that duration.
export type RangeMode = "free" | "timed";

/** Selectable timed-challenge lengths (seconds). */
export const TIMED_DURATIONS = [30, 60] as const;
export type TimedDuration = (typeof TIMED_DURATIONS)[number];

export interface RangeStats {
  shots: number;
  hits: number;
  /** Monotonic counter bumped on every target hit (drives the reticle marker). */
  hitTick: number;
  /** Running score (points × streak multiplier per hit). */
  score: number;
  /** Consecutive hits without a miss. */
  streak: number;
  /** Best streak reached this session/run. */
  bestStreak: number;
  /** Current streak multiplier (1–4×). */
  multiplier: number;
  /** Zone of the most recent hit (for the floating gain readout). */
  lastZone: HitZone | null;
  /** Points awarded by the most recent hit (already multiplied). */
  lastGain: number;
  /** Bumped on every scored hit so the HUD can replay a "+N" pop. */
  gainTick: number;
  /** `free` open practice or `timed` countdown challenge. */
  mode: RangeMode;
  /** Selected timed-challenge duration (seconds). */
  duration: TimedDuration;
  /** Seconds left in the active timed run. */
  timeLeft: number;
  /** True while a timed countdown is ticking. */
  running: boolean;
  /** True once a timed run has elapsed (show the result banner). */
  finished: boolean;
  /** Score of the most recently finished timed run. */
  finalScore: number;
  /** True when the last finished run set a new record for its duration. */
  newBest: boolean;
  /** Best score per timed duration (persisted to localStorage). */
  bestScores: Record<number, number>;
}

const BEST_KEY = "arpg-range-best";

function loadBestScores(): Record<number, number> {
  const out: Record<number, number> = {};
  for (const d of TIMED_DURATIONS) out[d] = 0;
  if (typeof window === "undefined") return out;
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      for (const d of TIMED_DURATIONS) {
        const v = parsed[String(d)];
        if (typeof v === "number" && Number.isFinite(v)) out[d] = v;
      }
    }
  } catch {
    // Corrupt/blocked storage → fall back to zeros.
  }
  return out;
}

function saveBestScores(scores: Record<number, number>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(scores));
  } catch {
    // Storage blocked (private mode / quota) — best stays in-memory only.
  }
}

function freshStats(): RangeStats {
  return {
    shots: 0,
    hits: 0,
    hitTick: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    multiplier: 1,
    lastZone: null,
    lastGain: 0,
    gainTick: 0,
    mode: "free",
    duration: 30,
    timeLeft: 0,
    running: false,
    finished: false,
    finalScore: 0,
    newBest: false,
    bestScores: loadBestScores(),
  };
}

let stats: RangeStats = freshStats();
const statsListeners = new Set<() => void>();

function emitStats(): void {
  for (const l of statsListeners) l();
}

export function getRangeStats(): RangeStats {
  return stats;
}

export function subscribeRangeStats(listener: () => void): () => void {
  statsListeners.add(listener);
  return () => statsListeners.delete(listener);
}

// Scoring is live in free practice always, and in a timed run only while the
// clock is ticking (no points after time expires, before the next run).
function scoringActive(): boolean {
  return stats.mode === "free" || stats.running;
}

/** Count one fired round; a miss breaks the streak (resets the multiplier). */
export function registerShotFired(hit: boolean): void {
  if (!scoringActive()) return;
  if (hit) {
    stats = { ...stats, shots: stats.shots + 1 };
  } else {
    stats = { ...stats, shots: stats.shots + 1, streak: 0, multiplier: 1 };
  }
  emitStats();
}

/**
 * Apply a confirmed target hit: knock it down (pop-ups), flash, ding, and award
 * points for the strike zone scaled by the current hit-streak multiplier. The
 * world strike `point` (from resolveShot) drives the head / center / ring bonus.
 */
export function registerHit(id: string, point: Vec3): void {
  const t = targetById.get(id);
  if (!t) return;
  t.hitFlash = 1;
  if (t.def.kind === "popup" && t.phase === "up") {
    t.phase = "falling";
    t.phaseT = 0;
  }
  playHitSound(t.def.kind);
  if (!scoringActive()) {
    // Out-of-clock hit still knocks the target + dings, but scores nothing.
    return;
  }
  const [cx, cy, cz] = t.def.pos;
  const [hx, hy, hz] = t.def.half;
  const center: Vec3 = { x: cx, y: cy, z: cz };
  const half: Vec3 = { x: hx, y: hy, z: hz };
  const zoneScore =
    t.def.kind === "popup"
      ? popupHitScore(point, center, half)
      : plateHitScore(point, center, half);
  const streak = stats.streak + 1;
  const multiplier = streakMultiplier(streak);
  const gain = zoneScore.base * multiplier;
  stats = {
    ...stats,
    hits: stats.hits + 1,
    hitTick: stats.hitTick + 1,
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    multiplier,
    score: stats.score + gain,
    lastZone: zoneScore.zone,
    lastGain: gain,
    gainTick: stats.gainTick + 1,
  };
  emitStats();
}

// Stand every target back up + restart the slide clock (shared by reset +
// starting a timed run), so moving targets re-sync to their start phase.
function standTargets(): void {
  rangeTime = 0;
  for (const t of targets) {
    t.phase = "up";
    t.phaseT = 0;
    t.hitFlash = 0;
    const [x, y, z] = targetCenterAt(t.def, rangeTime);
    t.livePos[0] = x;
    t.livePos[1] = y;
    t.livePos[2] = z;
  }
}

/** Reset to idle / free-practice: clear the score and stand the targets up. */
export function resetRange(): void {
  standTargets();
  const bestScores = stats.bestScores;
  stats = { ...freshStats(), bestScores };
  emitStats();
}

/** Start a fresh timed challenge of the given length (resets the scoreboard). */
export function startTimedChallenge(duration: TimedDuration): void {
  standTargets();
  const bestScores = stats.bestScores;
  stats = {
    ...freshStats(),
    bestScores,
    mode: "timed",
    duration,
    timeLeft: duration,
    running: true,
    finished: false,
  };
  emitStats();
}

// End the active timed run: lock the score, record a new best if beaten.
function finishTimedChallenge(): void {
  const prevBest = stats.bestScores[stats.duration] ?? 0;
  const newBest = stats.score > prevBest;
  const bestScores = newBest
    ? { ...stats.bestScores, [stats.duration]: stats.score }
    : stats.bestScores;
  if (newBest) saveBestScores(bestScores);
  stats = {
    ...stats,
    running: false,
    finished: true,
    timeLeft: 0,
    finalScore: stats.score,
    newBest,
    bestScores,
    streak: 0,
    multiplier: 1,
  };
  emitStats();
}

// ── Hit audio (lazy WebAudio; no-op when unavailable, e.g. headless) ─────────
let audioCtx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioCtx) {
    const AC =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  return audioCtx;
}

function playHitSound(kind: TargetKind): void {
  const ctx = getAudioCtx();
  if (!ctx) return;
  if (ctx.state === "suspended") void ctx.resume();
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  if (kind === "static") {
    // Crisp metallic "ping".
    osc.type = "square";
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.08);
  } else {
    // Lower "thunk" as the board tips over.
    osc.type = "triangle";
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(150, now + 0.18);
  }
  const dur = kind === "static" ? 0.12 : 0.22;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.25, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.start(now);
  osc.stop(now + dur + 0.02);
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

// ── Camera shake (trauma model, frame-read by CameraRig) ─────────────────────
// Decoupled from `recoil` (which is a directed aim-climb): `shake` is an
// omnidirectional impulse that punches the camera on each shot. We store a
// 0..1 `trauma` and shake by trauma² (Squirrel Eiserloh's model) so a single
// shot is a soft bump while rapid auto-fire stacks into a hard rattle, and
// `time` drives the high-frequency noise. Trauma decays LINEARLY so it returns
// to exactly 0 (no lingering micro-jitter), unlike the exponential recoil decay.
export const shake = {
  /** Current trauma, 0..1. CameraRig shakes by trauma². */
  trauma: 0,
  /** Monotonic clock (seconds) driving the shake noise. */
  time: 0,
  /** Active per-weapon shake profile (updated each shot). */
  profile: shakeProfileFor("rifle"),
  /** Directional bias from last recoil yaw (screen-space couple). */
  yawBias: 0,
};

const SHAKE_BIAS_DECAY = 14;

// Apply one shot's recoil scaled by the weapon's `recoilScale` (1 = rifle). The
// per-shot kick comes from the pure `recoilKick`; here we accumulate + clamp it
// onto the live transient that CameraRig + the weapon mesh read each frame.
export function addRecoil(recoilScale: number): void {
  const k = recoilKick(recoilScale);
  recoil.camPitch = Math.min(0.2, recoil.camPitch + k.pitch);
  recoil.camYaw += k.yaw;
  recoil.weapon = Math.min(0.08, recoil.weapon + k.weapon);
}

// Add one shot's worth of camera-shake trauma (clamped to 1). Profile is
// per-weapon-kind (shotgun = heavy punch + roll; bow = soft bump).
export function addShake(recoilScale: number, kind: WeaponKind = "rifle"): void {
  const profile = shakeProfileFor(kind);
  shake.profile = profile;
  shake.trauma = Math.min(1, shake.trauma + profile.perShot * recoilScale);
  shake.yawBias = Math.min(0.12, Math.max(-0.12, recoil.camYaw * profile.recoilYawCouple));
}

/** Spawn a tracer segment from `from` to `to`. Pure VFX. */
export function spawnTracer(from: THREE.Vector3, to: THREE.Vector3): void {
  const tr = spawnFrom(tracers);
  if (!tr) return;
  tr.active = true;
  tr.t = 0;
  tr.from.copy(from);
  tr.to.copy(to);
}

/** Spawn a muzzle flash at `pos`. Pure VFX. */
export function spawnFlash(pos: THREE.Vector3): void {
  const fl = spawnFrom(flashes);
  if (!fl) return;
  fl.active = true;
  fl.t = 0;
  fl.pos.copy(pos);
}

/** Spawn a flat ground scorch ring at `pos`. Pure VFX. */
export function spawnImpactMark(pos: THREE.Vector3): void {
  const im = spawnFrom(impacts);
  if (!im) return;
  im.active = true;
  im.t = 0;
  im.pos.copy(pos);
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
  for (const sp of sparks) {
    if (!sp.active) continue;
    sp.t += dt;
    if (sp.t >= sp.life) sp.active = false;
  }
  for (const sm of smokes) {
    if (!sm.active) continue;
    sm.t += dt;
    if (sm.t >= sm.life) {
      sm.active = false;
      continue;
    }
    sm.pos.addScaledVector(sm.vel, dt);
    // Air drag slows the outward roll; a touch of lift keeps the cloud rising.
    sm.vel.x -= sm.vel.x * 1.8 * dt;
    sm.vel.z -= sm.vel.z * 1.8 * dt;
    sm.vel.y = sm.vel.y * (1 - 1.1 * dt) + 0.2 * dt;
  }
  // Integrate live projectiles (rpg/bow) + resolve any landings this frame.
  updateProjectiles(dt);
  // Advance the range clock + slide every moving target to its live center.
  rangeTime += dt;
  for (const t of targets) {
    if (t.def.motion) {
      const [x, y, z] = targetCenterAt(t.def, rangeTime);
      t.livePos[0] = x;
      t.livePos[1] = y;
      t.livePos[2] = z;
    }
  }
  // Advance each target: decay its hit flash + run the pop-up phase machine.
  for (const t of targets) {
    if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt / HIT_FLASH_TIME);
    if (t.def.kind !== "popup" || t.phase === "up") continue;
    t.phaseT += dt;
    if (t.phase === "falling" && t.phaseT >= KNOCK_DUR) {
      t.phase = "down";
      t.phaseT = 0;
    } else if (t.phase === "down" && t.phaseT >= DOWN_TIME) {
      t.phase = "rising";
      t.phaseT = 0;
    } else if (t.phase === "rising" && t.phaseT >= RAISE_DUR) {
      t.phase = "up";
      t.phaseT = 0;
    }
  }
  const d = Math.exp(-RECOIL_DECAY * dt);
  recoil.camPitch *= d;
  recoil.camYaw *= d;
  recoil.weapon *= d;

  // Camera shake: advance the noise clock and bleed trauma off linearly so it
  // lands on exactly 0 (CameraRig reads `shake` after it positions the camera).
  shake.time += dt;
  shake.trauma = Math.max(0, shake.trauma - shake.profile.decay * dt);
  const biasD = Math.exp(-SHAKE_BIAS_DECAY * dt);
  shake.yawBias *= biasD;

  // Tick the timed-challenge countdown; end the run when it elapses.
  if (stats.running) {
    const left = stats.timeLeft - dt;
    if (left <= 0) {
      finishTimedChallenge();
    } else {
      stats = { ...stats, timeLeft: left };
      emitStats();
    }
  }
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
