/**
 * Islands hub — 4 Warlords deck stations (user marks 2026-08-04).
 *
 * Screenshot annotation on The Grudge (bow screen-left, stern cabin right):
 *   1 · Port bow (crates)     green
 *   2 · Mid hatch             green
 *   3 · Mid upper / mast      green
 *   4 · Stern cabin deck      green
 *
 * Primary mesh: opener-scene.glb (GrudgeBuilder airship-zone — no pink birds).
 * Legacy: interdimensional_floating_islands.glb Cube058_85 (had pink decoys).
 * After SI fit (opener ~72 m span): LOA from hull AABB; deckY from plant ray.
 *
 * SI only — heroes use deployGrudge6 (≈1.8 m). No second scale fit.
 */
import * as THREE from "three";
import type { DeckLocId } from "./deck/DeckLocations";

/** Normalized station on the hull AABB. */
export interface DeckStationDef {
  /** 1–4 matching UI slot index + yellow numbers */
  slot: 0 | 1 | 2 | 3;
  label: string;
  /** Deck graph id (pathfinding home) */
  locId: DeckLocId;
  /**
   * u along LOA: 0 = bow (+Z), 1 = stern (−Z)
   * (camera select shot: bow left / stern right)
   */
  u: number;
  /**
   * v across beam: −1 = port (−X), +1 = starboard (+X)
   */
  v: number;
  /** Extra Y above main deck top (cabin roof / quarterdeck) */
  yLift: number;
  /** Soft wander radius for green pad (metres) */
  greenR: number;
}

/**
 * User green zones — tuned to Screenshot 2026-08-04 011231.png
 * on live Cube058_85 after islands SI fit.
 */
export const ISLANDS_DECK_STATIONS: DeckStationDef[] = [
  {
    slot: 0,
    label: "1 · Bow",
    locId: "stairs_fore",
    u: 0.16,
    v: -0.38,
    yLift: 0.02,
    greenR: 1.1,
  },
  {
    slot: 1,
    label: "2 · Mid hatch",
    locId: "stairs_mid",
    u: 0.48,
    v: 0.06,
    yLift: 0.02,
    greenR: 1.0,
  },
  {
    slot: 2,
    label: "3 · Mid upper",
    locId: "captain_door",
    u: 0.38,
    v: -0.12,
    yLift: 0.06,
    greenR: 1.15,
  },
  {
    slot: 3,
    label: "4 · Stern cabin",
    locId: "wheel",
    u: 0.86,
    v: 0.14,
    yLift: 1.05,
    greenR: 1.25,
  },
];

/** Slot index → home loc (pathfinding). */
export const ISLANDS_SLOT_HOME: DeckLocId[] = ISLANDS_DECK_STATIONS.map(
  (s) => s.locId,
);

export interface IslandsShipDeck {
  /** Hull object (Cube058_85 when present) */
  ship: THREE.Object3D;
  /** Walkable / hull AABB in world space */
  box: THREE.Box3;
  center: THREE.Vector3;
  size: THREE.Vector3;
  /** Main deck Y (feet) — not balloon top */
  deckY: number;
  /** Long axis is Z for this bake */
  longAxis: "z";
  /** Bow at +Z */
  bowSignZ: 1;
  /** World feet for each graph loc */
  locWorld: Map<DeckLocId, THREE.Vector3>;
  /** World feet for 4 hero slots (same as green homes) */
  slotFeet: THREE.Vector3[];
  /** Midship muster (spawn before path-to-home) */
  muster: THREE.Vector3;
}

const SHIP_NAME_RE =
  /cube058|object_219|airship|the.?grudge|warlords.?ship|opener|hull|boat|ship/i;

/**
 * Find The Grudge hull inside islands GLB (post SI fit + ground).
 * Prefers Cube058_85; falls back to largest elongated mesh near stage hint.
 */
export function findIslandsAirship(
  root: THREE.Object3D,
  stageHint?: THREE.Vector3,
): THREE.Object3D | null {
  let named: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (named) return;
    if (SHIP_NAME_RE.test(o.name)) named = o;
  });
  if (named) return named;

  const hint = stageHint ?? new THREE.Vector3(0, 44.5, 0);
  let best: THREE.Object3D | null = null;
  let bestScore = -1;
  const bb = new THREE.Box3();
  const size = new THREE.Vector3();
  const ctr = new THREE.Vector3();

  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    bb.setFromObject(m);
    if (bb.isEmpty()) return;
    bb.getSize(size);
    bb.getCenter(ctr);
    const long = Math.max(size.x, size.z);
    const short = Math.min(size.x, size.z);
    // Ship-like: long hull, not sky shell, near stage
    if (long < 12 || long > 45) return;
    if (short < 4 || short > 28) return;
    if (size.y < 3 || size.y > 18) return;
    const dist = Math.hypot(ctr.x - hint.x, ctr.z - hint.z);
    if (dist > 28) return;
    const score = long * short - dist * 2;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  });
  return best;
}

function feetOnBox(
  box: THREE.Box3,
  u: number,
  v: number,
  yLift: number,
  deckY: number,
): THREE.Vector3 {
  // u: 0 bow (+Z max) → 1 stern (−Z min)
  const z = THREE.MathUtils.lerp(box.max.z, box.min.z, THREE.MathUtils.clamp(u, 0, 1));
  // v: −1 port (−X) → +1 starboard (+X) — inset from rails
  const halfX = (box.max.x - box.min.x) * 0.5;
  const midX = (box.max.x + box.min.x) * 0.5;
  const inset = 0.72; // stay on deck, not over rail/balloon
  const x = midX + THREE.MathUtils.clamp(v, -1, 1) * halfX * inset;
  return new THREE.Vector3(x, deckY + yLift, z);
}

/**
 * Build deck station world positions from the islands airship hull.
 */
export function buildIslandsShipDeck(
  root: THREE.Object3D,
  stageHint?: THREE.Vector3,
): IslandsShipDeck | null {
  const ship = findIslandsAirship(root, stageHint);
  if (!ship) return null;

  root.updateMatrixWorld(true);
  ship.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ship);
  if (box.isEmpty()) return null;

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  // Main deck: opener hull+islands ~mid band; balloon-heavy legacy a bit lower
  const deckY = box.min.y + size.y * (size.y > 12 ? 0.28 : 0.38);

  const locWorld = new Map<DeckLocId, THREE.Vector3>();

  // User green homes
  for (const st of ISLANDS_DECK_STATIONS) {
    locWorld.set(st.locId, feetOnBox(box, st.u, st.v, st.yLift, deckY));
  }

  // Transit / path graph extras (between greens so BFS has mid points)
  locWorld.set(
    "quarterdeck",
    feetOnBox(box, 0.68, 0.0, 0.35, deckY),
  );
  locWorld.set(
    "stairs_aft",
    feetOnBox(box, 0.72, -0.22, 0.15, deckY),
  );

  const slotFeet = ISLANDS_DECK_STATIONS.map((st) =>
    (locWorld.get(st.locId) ?? feetOnBox(box, st.u, st.v, st.yLift, deckY)).clone(),
  );

  const muster = feetOnBox(box, 0.42, 0.0, 0.02, deckY);

  console.info(
    `[IslandsDeck] ship=${ship.name} LOA=${Math.max(size.x, size.z).toFixed(1)}m beam=${Math.min(size.x, size.z).toFixed(1)}m deckY=${deckY.toFixed(2)}`,
    "slots",
    slotFeet.map((p, i) => `#${i + 1}(${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)})`).join(" "),
  );

  return {
    ship,
    box,
    center,
    size,
    deckY,
    longAxis: "z",
    bowSignZ: 1,
    locWorld,
    slotFeet,
    muster,
  };
}

/** Raycast down for feet Y on ship/islands meshes. */
export function sampleIslandsGroundY(
  raycaster: THREE.Raycaster,
  meshes: THREE.Object3D[],
  x: number,
  z: number,
  fromY: number,
  fallback: number,
): number {
  const origin = new THREE.Vector3(x, fromY + 6, z);
  raycaster.set(origin, new THREE.Vector3(0, -1, 0));
  raycaster.far = 40;
  const hits = raycaster.intersectObjects(meshes, true);
  for (const h of hits) {
    // Ignore tiny junk / sky
    if (h.point.y < fallback - 8) continue;
    if (h.point.y > fromY + 5) continue;
    return h.point.y + 0.01;
  }
  return fallback;
}

/** Optional green pad mesh (selection ring) at station. */
export function makeStationPad(
  feet: THREE.Vector3,
  radius: number,
  color: number,
): THREE.Mesh {
  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 32),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.copy(feet);
  pad.position.y += 0.03;
  return pad;
}
