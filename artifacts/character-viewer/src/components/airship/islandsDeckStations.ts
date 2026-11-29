/**
 * Islands hub — legacy UV/LOA deck stations (pink islands / LOA plant).
 *
 * **Opener-scene.glb runtime pathfinding SSOT is NOT this file.**
 * Use `openerDeckMeshSsot.ts` + `openerDeckPathAI.ts` (stairs = 2 m, mesh anchors).
 *
 * Kept for WarlordsEraCinema / legacy islands helpers only.
 *
 * Scale notes (legacy):
 *   - grudge6 heroes ≈ 1.8 m (deployGrudge6 only — never re-scale)
 *   - Old LOA re-fit SHIP_TARGET_LOA_M (22 m) — superseded by stairs SI on opener
 */
import * as THREE from "three";
import type { DeckLocId } from "./deck/DeckLocations";

/** Normalized station on the hull AABB. */
export interface DeckStationDef {
  slot: 0 | 1 | 2 | 3;
  label: string;
  locId: DeckLocId;
  /** u along LOA: 0 = bow (+Z), 1 = stern (−Z) */
  u: number;
  /** v across beam: −1 = port (−X), +1 = starboard (+X) */
  v: number;
  yLift: number;
  greenR: number;
}

/**
 * User green zones — tuned so 1.8 m heroes stand on walkable planks, not balloon/rails.
 * Inset via feetOnBox inset 0.55–0.68.
 */
export const ISLANDS_DECK_STATIONS: DeckStationDef[] = [
  {
    slot: 0,
    label: "1 · Bow",
    locId: "stairs_fore",
    u: 0.14,
    v: -0.32,
    yLift: 0.02,
    greenR: 0.95,
  },
  {
    slot: 1,
    label: "2 · Mid hatch",
    locId: "stairs_mid",
    u: 0.42,
    v: 0.04,
    yLift: 0.02,
    greenR: 0.9,
  },
  {
    slot: 2,
    label: "3 · Mid upper",
    locId: "captain_door",
    u: 0.55,
    v: -0.08,
    yLift: 0.04,
    greenR: 0.95,
  },
  {
    slot: 3,
    label: "4 · Stern cabin",
    locId: "wheel",
    u: 0.82,
    v: 0.1,
    yLift: 0.08,
    greenR: 1.05,
  },
];

export const ISLANDS_SLOT_HOME: DeckLocId[] = ISLANDS_DECK_STATIONS.map((s) => s.locId);

/** Target LOA of The Grudge after SI so 1.8 m heroes read correctly on deck. */
export const SHIP_TARGET_LOA_M = 22;
/** Acceptable ship LOA band before re-fit (metres). */
export const SHIP_LOA_OK: [number, number] = [14, 34];

export interface IslandsShipDeck {
  ship: THREE.Object3D;
  box: THREE.Box3;
  center: THREE.Vector3;
  size: THREE.Vector3;
  deckY: number;
  longAxis: "z";
  bowSignZ: 1;
  locWorld: Map<DeckLocId, THREE.Vector3>;
  slotFeet: THREE.Vector3[];
  muster: THREE.Vector3;
  /** Ship length overall after SI (max of x/z size) */
  loaM: number;
}

const SHIP_NAME_RE =
  /cube058|object_219|airship|the.?grudge|warlords.?ship|opener|hull|boat|ship|galleon|deck|mast|cabin|rudder|helm/i;
const TERRAIN_SKIP_RE =
  /island|grass|cliff|rock|terrain|ground|tree|foliage|leaf|cloud|sky|water|waterfall|bird|pink|decoy|mountain|soil|dirt/i;

/**
 * Find The Grudge hull inside islands GLB (post SI fit + ground).
 * Never pick floating grass islands — that parked heroes off-deck.
 */
export function findIslandsAirship(
  root: THREE.Object3D,
  stageHint?: THREE.Vector3,
): THREE.Object3D | null {
  let named: THREE.Object3D | null = null;
  let namedScore = -1;
  root.traverse((o) => {
    if (!SHIP_NAME_RE.test(o.name) || TERRAIN_SKIP_RE.test(o.name)) return;
    const bb = new THREE.Box3().setFromObject(o);
    if (bb.isEmpty()) return;
    const size = bb.getSize(new THREE.Vector3());
    const long = Math.max(size.x, size.z);
    const score = long * (SHIP_NAME_RE.test(o.name) ? 2 : 1);
    if (score > namedScore && long > 6) {
      namedScore = score;
      named = o;
    }
  });
  if (named) return named;

  const hint = stageHint ?? new THREE.Vector3(0, 4, 0);
  let best: THREE.Object3D | null = null;
  let bestScore = -1;
  const bb = new THREE.Box3();
  const size = new THREE.Vector3();
  const ctr = new THREE.Vector3();

  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const n = `${m.name} ${m.parent?.name ?? ""}`;
    if (TERRAIN_SKIP_RE.test(n)) return;
    bb.setFromObject(m);
    if (bb.isEmpty()) return;
    bb.getSize(size);
    bb.getCenter(ctr);
    const long = Math.max(size.x, size.z);
    const short = Math.min(size.x, size.z);
    // Ship-like: elongated hull, mid-size after SI (not whole island plate)
    if (long < 8 || long > 48) return;
    if (short < 2.5 || short > 22) return;
    if (size.y < 1.5 || size.y > 22) return;
    // Prefer longer than tall (hull, not tower island)
    if (long < size.y * 0.85) return;
    const dist = Math.hypot(ctr.x - hint.x, ctr.z - hint.z);
    if (dist > 40) return;
    let score = long * short * (long / Math.max(short, 0.1)) - dist * 1.5;
    if (SHIP_NAME_RE.test(n)) score *= 2.5;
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
  /** Keep heroes inside rails (0.55–0.7) */
  inset = 0.58,
): THREE.Vector3 {
  const z = THREE.MathUtils.lerp(box.max.z, box.min.z, THREE.MathUtils.clamp(u, 0, 1));
  const halfX = (box.max.x - box.min.x) * 0.5;
  const midX = (box.max.x + box.min.x) * 0.5;
  const x = midX + THREE.MathUtils.clamp(v, -1, 1) * halfX * inset;
  return new THREE.Vector3(x, deckY + yLift, z);
}

/**
 * Raycast deck top on **ship only** — midship + 4 samples for robust deckY.
 */
export function measureShipDeckY(
  ship: THREE.Object3D,
  box: THREE.Box3,
  raycaster: THREE.Raycaster,
): number {
  const size = box.getSize(new THREE.Vector3());
  const ctr = box.getCenter(new THREE.Vector3());
  const fromY = box.max.y + 2;
  const samples: THREE.Vector3[] = [
    new THREE.Vector3(ctr.x, fromY, ctr.z),
    new THREE.Vector3(ctr.x, fromY, ctr.z + size.z * 0.15),
    new THREE.Vector3(ctr.x, fromY, ctr.z - size.z * 0.15),
    new THREE.Vector3(ctr.x + size.x * 0.1, fromY, ctr.z),
    new THREE.Vector3(ctr.x - size.x * 0.1, fromY, ctr.z),
  ];
  const ys: number[] = [];
  const dir = new THREE.Vector3(0, -1, 0);
  for (const origin of samples) {
    raycaster.set(origin, dir);
    raycaster.far = size.y + 8;
    const hits = raycaster.intersectObject(ship, true);
    for (const h of hits) {
      // Skip balloon / sail (high, thin)
      if (h.point.y > box.min.y + size.y * 0.72) continue;
      if (h.point.y < box.min.y + size.y * 0.08) continue;
      ys.push(h.point.y);
      break;
    }
  }
  if (ys.length >= 2) {
    ys.sort((a, b) => a - b);
    // Median — resists mast/sail outliers
    return ys[Math.floor(ys.length / 2)]! + 0.02;
  }
  // Fallback: lower third of hull AABB (main deck, not balloon)
  return box.min.y + size.y * 0.32;
}

/**
 * Build deck station world positions from the islands airship hull.
 */
export function buildIslandsShipDeck(
  root: THREE.Object3D,
  stageHint?: THREE.Vector3,
  raycaster?: THREE.Raycaster,
): IslandsShipDeck | null {
  const ship = findIslandsAirship(root, stageHint);
  if (!ship) return null;

  root.updateMatrixWorld(true);
  ship.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ship);
  if (box.isEmpty()) return null;

  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const loaM = Math.max(size.x, size.z);
  const ray = raycaster ?? new THREE.Raycaster();
  const deckY = measureShipDeckY(ship, box, ray);

  const locWorld = new Map<DeckLocId, THREE.Vector3>();

  for (const st of ISLANDS_DECK_STATIONS) {
    locWorld.set(st.locId, feetOnBox(box, st.u, st.v, st.yLift, deckY));
  }
  locWorld.set("quarterdeck", feetOnBox(box, 0.65, 0.0, 0.05, deckY));
  locWorld.set("stairs_aft", feetOnBox(box, 0.7, -0.18, 0.04, deckY));

  const slotFeet = ISLANDS_DECK_STATIONS.map((st) =>
    (locWorld.get(st.locId) ?? feetOnBox(box, st.u, st.v, st.yLift, deckY)).clone(),
  );

  const muster = feetOnBox(box, 0.4, 0.0, 0.02, deckY);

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
    loaM,
  };
}

/**
 * After whole-scene SI fit, re-scale root so ship LOA ≈ SHIP_TARGET_LOA_M.
 * Keeps 1.8 m heroes correct relative to deck walk paths.
 * Returns new scale multiplier applied (1 = no change).
 */
export function refitRootSoShipLoa(
  root: THREE.Object3D,
  ship: THREE.Object3D,
  targetLoaM = SHIP_TARGET_LOA_M,
  okBand: [number, number] = SHIP_LOA_OK,
): number {
  root.updateMatrixWorld(true);
  ship.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ship);
  if (box.isEmpty()) return 1;
  const size = box.getSize(new THREE.Vector3());
  const loa = Math.max(size.x, size.z);
  if (loa < 1e-3) return 1;
  if (loa >= okBand[0] && loa <= okBand[1]) return 1;
  const sc = targetLoaM / loa;
  if (Math.abs(sc - 1) < 0.04) return 1;
  root.scale.multiplyScalar(sc);
  root.updateMatrixWorld(true);
  // Re-center XZ + plant min.y = 0
  const box2 = new THREE.Box3().setFromObject(root);
  const ctr2 = box2.getCenter(new THREE.Vector3());
  root.position.x -= ctr2.x;
  root.position.z -= ctr2.z;
  root.position.y -= box2.min.y;
  root.updateMatrixWorld(true);
  return sc;
}

/** Clamp XZ onto ship deck rectangle (inset from rails). */
export function clampToShipDeckXZ(
  x: number,
  z: number,
  box: THREE.Box3,
  inset = 0.88,
): { x: number; z: number } {
  const cx = (box.min.x + box.max.x) * 0.5;
  const cz = (box.min.z + box.max.z) * 0.5;
  const hx = ((box.max.x - box.min.x) * 0.5) * inset;
  const hz = ((box.max.z - box.min.z) * 0.5) * inset;
  return {
    x: THREE.MathUtils.clamp(x, cx - hx, cx + hx),
    z: THREE.MathUtils.clamp(z, cz - hz, cz + hz),
  };
}

/**
 * Raycast down for feet Y — **prefer ship mesh hits** over island grass.
 */
export function sampleIslandsGroundY(
  raycaster: THREE.Raycaster,
  meshes: THREE.Object3D[],
  x: number,
  z: number,
  fromY: number,
  fallback: number,
  preferShip?: THREE.Object3D | null,
): number {
  const origin = new THREE.Vector3(x, fromY + 8, z);
  raycaster.set(origin, new THREE.Vector3(0, -1, 0));
  raycaster.far = 50;

  if (preferShip) {
    const shipHits = raycaster.intersectObject(preferShip, true);
    for (const h of shipHits) {
      if (h.point.y < fallback - 6) continue;
      if (h.point.y > fromY + 6) continue;
      return h.point.y + 0.02;
    }
  }

  const hits = raycaster.intersectObjects(meshes, true);
  for (const h of hits) {
    if (h.point.y < fallback - 8) continue;
    if (h.point.y > fromY + 5) continue;
    // Skip obvious terrain names when ship preferred
    if (preferShip && TERRAIN_SKIP_RE.test(h.object.name)) continue;
    return h.point.y + 0.02;
  }
  return fallback;
}

/** Green pad mesh at station. */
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
      opacity: 0.38,
      depthWrite: false,
    }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.copy(feet);
  pad.position.y += 0.04;
  return pad;
}
