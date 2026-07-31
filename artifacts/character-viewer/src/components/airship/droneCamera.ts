/**
 * SI cinematic drone camera for The Grudge airship.
 *
 * Framing SSOT (2 m human / ~22 m deck):
 *   - Camera NEVER enters character mesh or under deck
 *   - Near plane ≥ 0.35 m
 *   - Min orbit ~ 4× human height (~8 m) from look target
 *   - Intro = wide establish; cruise = gentle ship orbit; focus = 3/4 hero
 *
 * Distances are metres (1 unit = 1 m).
 */
import * as THREE from "three";

export type DroneMode = "intro" | "cruise" | "focus" | "stairs";

/** 2 m pirate / 1.8 m hero yardstick */
const HUMAN_M = 2.0;

export interface DroneCameraConfig {
  deckOrigin: THREE.Vector3;
  lookAt: THREE.Vector3;
  /** Deck surface Y (feet plane) */
  deckY?: number;
  maxRadius: number;
  minHeight: number;
  maxHeight: number;
  intro: { pos: THREE.Vector3; look: THREE.Vector3 };
  establish: { pos: THREE.Vector3; look: THREE.Vector3 };
  nearRadius?: number;
  farRadius?: number;
  nearHeight?: number;
  farHeight?: number;
  /** Hard floor for camera distance from look / focus (m) */
  minSubjectDist?: number;
}

export interface DroneCameraState {
  mode: DroneMode;
  introT: number;
  cruiseT: number;
  pos: THREE.Vector3;
  look: THREE.Vector3;
  focusTarget: THREE.Vector3 | null;
  distanceU: number;
}

export function createDroneState(cfg: DroneCameraConfig): DroneCameraState {
  return {
    mode: "intro",
    introT: 0,
    cruiseT: 0,
    pos: cfg.intro.pos.clone(),
    look: cfg.intro.look.clone(),
    focusTarget: null,
    distanceU: 0.65,
  };
}

/**
 * Build SI establish + intro shots for a deck of known size.
 * Prefer {@link buildSkyboxAirshipShots} for Warlords cinema (camera in sky dome).
 */
export function buildSiDeckShots(opts: {
  deckOrigin: THREE.Vector3;
  deckLengthM: number;
  deckWidthM: number;
  deckY: number;
  humanM?: number;
  skyRadius?: number;
  shipHeightM?: number;
}): {
  lookAt: THREE.Vector3;
  establish: { pos: THREE.Vector3; look: THREE.Vector3 };
  intro: { pos: THREE.Vector3; look: THREE.Vector3 };
  nearRadius: number;
  farRadius: number;
  nearHeight: number;
  farHeight: number;
  minHeight: number;
  maxHeight: number;
  maxRadius: number;
  minSubjectDist: number;
} {
  // Delegate to skybox-aware framer when we have dome / hull height
  if (opts.skyRadius != null || opts.shipHeightM != null) {
    return buildSkyboxAirshipShots({
      shipCenter: opts.deckOrigin,
      deckY: opts.deckY,
      shipLengthM: opts.deckLengthM,
      shipWidthM: opts.deckWidthM,
      shipHeightM: opts.shipHeightM ?? opts.deckLengthM * 0.35,
      skyRadius: opts.skyRadius ?? Math.max(opts.deckLengthM * 6, 80),
      humanM: opts.humanM,
    });
  }

  const human = opts.humanM ?? HUMAN_M;
  const L = Math.max(opts.deckLengthM, 12);
  const o = opts.deckOrigin;
  const deckY = opts.deckY;
  const lookAt = new THREE.Vector3(o.x, deckY + human * 0.55, o.z);

  const estR = Math.max(L * 0.85, human * 9);
  const estH = Math.max(human * 3.2, L * 0.28);
  const establish = {
    pos: new THREE.Vector3(o.x + estR * 0.55, deckY + estH, o.z + estR * 0.75),
    look: lookAt.clone(),
  };
  const introR = estR * 1.35;
  const introH = estH * 1.25;
  const intro = {
    pos: new THREE.Vector3(o.x - introR * 0.7, deckY + introH, o.z + introR * 0.95),
    look: lookAt.clone(),
  };

  const nearRadius = Math.max(L * 0.42, human * 5);
  const farRadius = Math.max(L * 0.9, nearRadius * 1.6);
  const nearHeight = Math.max(human * 1.8, 3.6);
  const farHeight = Math.max(human * 4.5, nearHeight * 1.6);
  const minHeight = Math.max(human * 1.2, 2.4);
  const maxHeight = Math.max(farHeight * 1.15, human * 6);
  const maxRadius = Math.max(farRadius * 1.15, L * 1.1);
  const minSubjectDist = Math.max(human * 3.5, 7);

  return {
    lookAt,
    establish,
    intro,
    nearRadius,
    farRadius,
    nearHeight,
    farHeight,
    minHeight,
    maxHeight,
    maxRadius,
    minSubjectDist,
  };
}

/**
 * Warlords cinema SSOT: camera lives **inside the skybox** (sky dome BackSide),
 * looking **at the airship** so you always see:
 *   - sky / clouds / horizon
 *   - full airship hull + deck
 *   - warlords-era heroes + 3 pirate lords walking the deck
 *
 * Never place cam outside the dome (black void) or inside the hull mesh.
 */
export function buildSkyboxAirshipShots(opts: {
  shipCenter: THREE.Vector3;
  deckY: number;
  shipLengthM: number;
  shipWidthM: number;
  shipHeightM: number;
  skyRadius: number;
  humanM?: number;
}): {
  lookAt: THREE.Vector3;
  establish: { pos: THREE.Vector3; look: THREE.Vector3 };
  intro: { pos: THREE.Vector3; look: THREE.Vector3 };
  nearRadius: number;
  farRadius: number;
  nearHeight: number;
  farHeight: number;
  minHeight: number;
  maxHeight: number;
  maxRadius: number;
  minSubjectDist: number;
} {
  const human = opts.humanM ?? HUMAN_M;
  const L = Math.max(opts.shipLengthM, 14);
  const W = Math.max(opts.shipWidthM, 6);
  const H = Math.max(opts.shipHeightM, human * 3);
  const o = opts.shipCenter;
  const deckY = opts.deckY;

  // Hard: stay inside sky dome (leave margin so far plane still paints sky)
  const skyBudget = Math.max(
    Math.min(opts.skyRadius * 0.36, opts.skyRadius - 8),
    L * 1.35,
    human * 12,
  );

  // Aim at mid-deck: heroes + pirates at chest height, hull in frame
  const lookAt = new THREE.Vector3(o.x, deckY + human * 0.75, o.z);

  // ── Intro: high sky vantage → whole airship as silhouette in the dome ──
  const introR = Math.min(skyBudget, Math.max(L * 1.75, human * 13));
  const introH = Math.min(
    opts.skyRadius * 0.22,
    Math.max(H * 1.35, human * 5.5, L * 0.42),
  );
  const intro = {
    pos: new THREE.Vector3(
      o.x - introR * 0.72,
      deckY + introH,
      o.z + introR * 0.82,
    ),
    look: lookAt.clone(),
  };

  // ── Establish: 3/4 side-high — deck walkable + 4 slots + 3 pirates readable ──
  const estR = Math.min(skyBudget * 0.82, Math.max(L * 1.2, human * 10));
  const estH = Math.max(H * 0.72, human * 3.2, L * 0.22);
  const establish = {
    pos: new THREE.Vector3(
      o.x + estR * 0.58,
      deckY + estH,
      o.z + estR * 0.68,
    ),
    look: lookAt.clone(),
  };

  // ── Cruise band: always frames full ship; never dips into crew meshes ──
  // Near enough to see pirates walk; far enough for whole hull + sky
  const nearRadius = Math.max(L * 0.95, W * 1.4, human * 7.5);
  const farRadius = Math.min(skyBudget, Math.max(L * 1.55, nearRadius * 1.4));
  const nearHeight = Math.max(human * 2.2, H * 0.45, 4.0);
  const farHeight = Math.min(
    opts.skyRadius * 0.2,
    Math.max(human * 5.5, H * 0.95, nearHeight * 1.55),
  );
  const minHeight = Math.max(human * 1.5, 3.0);
  const maxHeight = Math.min(opts.skyRadius * 0.28, Math.max(farHeight * 1.2, human * 7));
  const maxRadius = Math.min(skyBudget * 1.02, Math.max(farRadius * 1.08, L * 1.4));
  // Stay clear of hull / character volumes
  const minSubjectDist = Math.max(human * 4.0, L * 0.38, 9);

  return {
    lookAt,
    establish,
    intro,
    nearRadius,
    farRadius,
    nearHeight,
    farHeight,
    minHeight,
    maxHeight,
    maxRadius,
    minSubjectDist,
  };
}

function pushOutsideSubject(
  cam: THREE.Vector3,
  subject: THREE.Vector3,
  minDist: number,
  deckY: number,
  minH: number,
): void {
  const dx = cam.x - subject.x;
  const dz = cam.z - subject.z;
  const r = Math.hypot(dx, dz);
  if (r < minDist && r > 1e-4) {
    const s = minDist / r;
    cam.x = subject.x + dx * s;
    cam.z = subject.z + dz * s;
  } else if (r < 1e-4) {
    cam.x = subject.x + minDist;
    cam.z = subject.z + minDist * 0.35;
  }
  // Always above deck + min height
  cam.y = Math.max(cam.y, deckY + minH);
}

function clampPos(
  p: THREE.Vector3,
  origin: THREE.Vector3,
  maxR: number,
  minH: number,
  maxH: number,
  deckY: number,
): THREE.Vector3 {
  const dx = p.x - origin.x;
  const dz = p.z - origin.z;
  const r = Math.hypot(dx, dz);
  if (r > maxR && r > 1e-4) {
    const s = maxR / r;
    p.x = origin.x + dx * s;
    p.z = origin.z + dz * s;
  }
  p.y = THREE.MathUtils.clamp(p.y, deckY + minH, deckY + maxH);
  return p;
}

function distanceBand(cfg: DroneCameraConfig): {
  nearR: number;
  farR: number;
  nearH: number;
  farH: number;
} {
  // Defaults already SI-safe if buildSiDeckShots was used
  const nearR = cfg.nearRadius ?? Math.max(cfg.maxRadius * 0.45, HUMAN_M * 5);
  const farR = cfg.farRadius ?? Math.max(nearR * 1.65, HUMAN_M * 9);
  const nearH = cfg.nearHeight ?? Math.max(cfg.minHeight, HUMAN_M * 1.8);
  const farH = cfg.farHeight ?? Math.max(nearH * 1.65, HUMAN_M * 4);
  return { nearR, farR, nearH, farH };
}

/**
 * Advance drone. Returns desired camera position + look (lerp in caller).
 */
export function updateDroneCamera(
  state: DroneCameraState,
  cfg: DroneCameraConfig,
  dt: number,
  t: number,
): { pos: THREE.Vector3; look: THREE.Vector3 } {
  const origin = cfg.deckOrigin;
  const deckY = cfg.deckY ?? origin.y;
  const minSub = cfg.minSubjectDist ?? HUMAN_M * 3.5;
  const INTRO_S = 7.5;
  const band = distanceBand(cfg);

  if (state.mode === "intro") {
    state.introT += dt;
    // Longer settle so players read airship + deck pirates from skybox
    const INTRO_LEN = 9.5;
    const u = Math.min(1, state.introT / INTRO_LEN);
    const s = u * u * (3 - 2 * u);
    // Skybox wide → establish (always outside hull, inside dome)
    state.pos.lerpVectors(cfg.intro.pos, cfg.establish.pos, s);
    state.look.lerpVectors(cfg.intro.look, cfg.establish.look, s);
    pushOutsideSubject(state.pos, state.look, minSub, deckY, cfg.minHeight);
    clampPos(state.pos, origin, cfg.maxRadius, cfg.minHeight, cfg.maxHeight, deckY);
    state.distanceU = THREE.MathUtils.lerp(0.92, 0.42, s);
    if (u >= 1) {
      state.mode = "cruise";
      state.cruiseT = 0;
    }
    return { pos: state.pos.clone(), look: state.look.clone() };
  }

  if (state.mode === "focus" && state.focusTarget) {
    const ft = state.focusTarget;
    // Chest look
    const chest = new THREE.Vector3(ft.x, ft.y + HUMAN_M * 0.55, ft.z);
    const ang = t * 0.28;
    // 3/4 hero shot — 3.5–4.5× human distance, never inside mesh
    const dist = Math.max(minSub, HUMAN_M * 4.0);
    const desired = new THREE.Vector3(
      chest.x + Math.sin(ang) * dist,
      deckY + HUMAN_M * 1.35,
      chest.z + Math.cos(ang) * dist,
    );
    pushOutsideSubject(desired, chest, minSub, deckY, cfg.minHeight);
    clampPos(desired, origin, cfg.maxRadius, cfg.minHeight, cfg.maxHeight, deckY);
    state.pos.lerp(desired, 1 - Math.exp(-2.2 * dt));
    state.look.lerp(chest, 1 - Math.exp(-2.5 * dt));
    state.distanceU = 0.2;
    return { pos: state.pos.clone(), look: state.look.clone() };
  }

  // ── Cruise: gentle elliptical orbit — always aerial, never low-pass through crew
  state.cruiseT += dt;
  const a = state.cruiseT * 0.11;
  const breathe = 0.5 + 0.5 * Math.sin(state.cruiseT * 0.28);
  state.distanceU = breathe;

  const radius = THREE.MathUtils.lerp(band.nearR, band.farR, state.distanceU);
  const height = THREE.MathUtils.lerp(band.nearH, band.farH, state.distanceU);

  const rx = radius * 1.05;
  const rz = radius * 0.88;
  const desired = new THREE.Vector3(
    origin.x + Math.sin(a) * rx,
    deckY + height + Math.sin(a * 0.4) * 0.25,
    origin.z + Math.cos(a * 0.95) * rz,
  );

  // NO midship low-pass — that was flying into Racalvin
  pushOutsideSubject(desired, cfg.lookAt, minSub * 0.85, deckY, cfg.minHeight);
  clampPos(desired, origin, cfg.maxRadius, cfg.minHeight, cfg.maxHeight, deckY);
  state.pos.lerp(desired, 1 - Math.exp(-1.15 * dt));

  // Look at deck center chest height
  const look = cfg.lookAt.clone();
  look.y = Math.max(look.y, deckY + HUMAN_M * 0.5);
  look.x += Math.sin(a * 0.35) * 0.35;
  look.z += Math.cos(a * 0.3) * 0.3;
  state.look.lerp(look, 1 - Math.exp(-1.5 * dt));

  // Final safety: if still too close, push out
  pushOutsideSubject(state.pos, state.look, minSub * 0.75, deckY, cfg.minHeight);

  return { pos: state.pos.clone(), look: state.look.clone() };
}

export function droneFocusHero(
  state: DroneCameraState,
  feet: THREE.Vector3 | null,
): void {
  if (feet) {
    state.mode = "focus";
    state.focusTarget = feet.clone();
  } else {
    state.mode = "cruise";
    state.focusTarget = null;
  }
}
