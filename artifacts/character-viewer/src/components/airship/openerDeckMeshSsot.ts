/**
 * Opener-scene.glb deck mesh SSOT — identify props and SI scale from stairs.
 *
 * Verified on `public/assets/world/airship/opener-scene.glb` (exact mesh names):
 *   Object_4     — main hull / deck plate (longest low body, LOA ~10.3 m after SI)
 *   Object_6     — stairs flight — SI yardstick (height → 2.0 m)
 *   Object_8     — steering wheel / helm assembly
 *   Object_1044  — cannon barrel (long thin ~1.5 m after SI)
 *   mesh_7       — secondary gun / rail cannon
 *   Object_13    — gold treasure chest (deck cluster, ~0.6 m tall after SI)
 *   mesh_24      — secondary chest / crate (deck edge)
 *   Object_30    — stair side / mid structure (near Object_6)
 *
 * Scale rule (SI):
 *   1 unit = 1 m after fit
 *   stairs height (Object_6 world Y size) → STAIRS_TARGET_HEIGHT_M (2.0)
 *   grudge6 heroes stay 1.8 m via deployGrudge6 — never re-scale heroes
 *
 * Pathfinding graph uses **world feet under these meshes** after SI fit.
 * Old UV/AABB station graph (islandsDeckStations LOA pads) is not used for AI.
 */

import * as THREE from "three";

/** Target world height of the stairs mesh after SI (metres). */
export const STAIRS_TARGET_HEIGHT_M = 2.0;

/** Human yardstick — heroes from deployGrudge6 only. */
export const HERO_HEIGHT_M = 1.8;

/**
 * Canonical mesh name → role on The Grudge (opener-scene bake).
 * Names are matched **exactly** (case-insensitive) — never substring
 * (Object_4 must not match Object_40 / Object_1044).
 */
export const OPENER_DECK_MESH = {
  hull: {
    id: "hull",
    names: ["Object_4"],
    role: "Main hull / walkable deck plate",
  },
  stairs: {
    id: "stairs",
    names: ["Object_6"],
    role: "Stairs flight — SI yardstick (2 m tall)",
  },
  stairsAlt: {
    id: "stairsAlt",
    names: ["Object_30"],
    role: "Secondary stair / side flight",
  },
  wheel: {
    id: "wheel",
    names: ["Object_8"],
    role: "Steering wheel / helm",
  },
  cannon: {
    id: "cannon",
    names: ["Object_1044"],
    role: "Cannon barrel (long thin)",
  },
  cannonAlt: {
    id: "cannonAlt",
    names: ["mesh_7"],
    role: "Secondary cannon / gun rail",
  },
  chest: {
    id: "chest",
    names: ["Object_13"],
    role: "Gold treasure chest (deck)",
  },
  chestAlt: {
    id: "chestAlt",
    names: ["mesh_24"],
    role: "Secondary chest / crate",
  },
} as const;

export type OpenerDeckMeshId = keyof typeof OPENER_DECK_MESH;

export type DeckPathNodeId =
  | "muster"
  | "stairs_base"
  | "stairs_top"
  | "wheel"
  | "cannon"
  | "cannon_alt"
  | "chest"
  | "bow"
  | "stern"
  | "midship";

export interface DeckPathNode {
  id: DeckPathNodeId;
  label: string;
  /** World feet after SI */
  feet: THREE.Vector3;
  links: DeckPathNodeId[];
  /** Source mesh id when anchored */
  meshId?: OpenerDeckMeshId;
}

export interface OpenerDeckAnchors {
  meshes: Map<OpenerDeckMeshId, THREE.Object3D>;
  boxes: Map<OpenerDeckMeshId, THREE.Box3>;
  /** Scale applied to root so stairs height = STAIRS_TARGET_HEIGHT_M */
  siScale: number;
  stairsHeightM: number;
  hullLoaM: number;
  deckY: number;
  nodes: Map<DeckPathNodeId, DeckPathNode>;
  /** 4 hero slot homes on deck (path node ids) */
  slotHomes: DeckPathNodeId[];
  slotFeet: THREE.Vector3[];
  ship: THREE.Object3D;
  shipBox: THREE.Box3;
  /** Resolved display table for logs / debug */
  identified: { id: OpenerDeckMeshId; name: string; role: string; size: THREE.Vector3 }[];
}

/** Exact case-insensitive name match only (no substring). */
function findByExactNames(
  root: THREE.Object3D,
  names: readonly string[],
): THREE.Object3D | null {
  const want = new Set(names.map((n) => n.toLowerCase()));
  let hit: THREE.Object3D | null = null;
  root.traverse((o) => {
    if (hit || !o.name) return;
    if (want.has(o.name.toLowerCase())) hit = o;
  });
  return hit;
}

/**
 * Fit whole opener root so stairs mesh world height = STAIRS_TARGET_HEIGHT_M.
 * Re-grounds so **hull deck** sits near Y=0 (not the distant island base).
 */
export function fitOpenerSceneByStairs(
  root: THREE.Object3D,
  stairsTargetM = STAIRS_TARGET_HEIGHT_M,
): { siScale: number; stairsHeightM: number; method: "stairs" | "hull_loa" } {
  root.updateMatrixWorld(true);
  const stairs =
    findByExactNames(root, OPENER_DECK_MESH.stairs.names) ||
    findByExactNames(root, OPENER_DECK_MESH.stairsAlt.names);
  const hull = findByExactNames(root, OPENER_DECK_MESH.hull.names);

  if (stairs) {
    const box = new THREE.Box3().setFromObject(stairs);
    const h = box.getSize(new THREE.Vector3()).y;
    if (h > 1e-4) {
      const sc = stairsTargetM / h;
      root.scale.multiplyScalar(sc);
      root.updateMatrixWorld(true);
      reGroundToShip(root, hull ?? stairs);
      return { siScale: sc, stairsHeightM: stairsTargetM, method: "stairs" };
    }
  }

  // Fallback: hull LOA → 28 m (galleon-ish with 1.8 m humans)
  if (hull) {
    const box = new THREE.Box3().setFromObject(hull);
    const size = box.getSize(new THREE.Vector3());
    const loa = Math.max(size.x, size.z);
    if (loa > 1e-4) {
      const sc = 28 / loa;
      root.scale.multiplyScalar(sc);
      root.updateMatrixWorld(true);
      reGroundToShip(root, hull);
      const sh = stairs
        ? new THREE.Box3().setFromObject(stairs).getSize(new THREE.Vector3()).y
        : 0;
      return { siScale: sc, stairsHeightM: sh, method: "hull_loa" };
    }
  }

  // Last resort: whole scene span 72 m (legacy)
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const span = Math.max(size.x, size.y, size.z, 1);
  const sc = 72 / span;
  root.scale.multiplyScalar(sc);
  root.updateMatrixWorld(true);
  reGroundToShip(root, hull ?? root);
  return { siScale: sc, stairsHeightM: 0, method: "hull_loa" };
}

/** Center XZ + put ship hull min.y at 0 (islands may hang below / around). */
function reGroundToShip(root: THREE.Object3D, ship: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(ship);
  if (!Number.isFinite(box.min.y)) {
    const whole = new THREE.Box3().setFromObject(root);
    const c = whole.getCenter(new THREE.Vector3());
    root.position.x -= c.x;
    root.position.z -= c.z;
    root.position.y -= whole.min.y;
    root.updateMatrixWorld(true);
    return;
  }
  const c = box.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= box.min.y;
  root.updateMatrixWorld(true);
}

function feetUnderMesh(mesh: THREE.Object3D, deckY: number): THREE.Vector3 {
  mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh);
  const c = box.getCenter(new THREE.Vector3());
  // Stand just in front of prop on deck (slight offset toward ship center later)
  return new THREE.Vector3(c.x, deckY + 0.02, c.z);
}

/**
 * Resolve mesh anchors + path graph after SI fit (stairs = 2 m).
 * Graph is mesh-first: chest · cannons · wheel · stairs, plus hull midship hub.
 */
export function buildOpenerDeckAnchors(root: THREE.Object3D): OpenerDeckAnchors | null {
  root.updateMatrixWorld(true);
  const meshes = new Map<OpenerDeckMeshId, THREE.Object3D>();
  const boxes = new Map<OpenerDeckMeshId, THREE.Box3>();
  const identified: OpenerDeckAnchors["identified"] = [];

  for (const key of Object.keys(OPENER_DECK_MESH) as OpenerDeckMeshId[]) {
    const def = OPENER_DECK_MESH[key];
    const m = findByExactNames(root, def.names);
    if (m) {
      meshes.set(key, m);
      const b = new THREE.Box3().setFromObject(m);
      boxes.set(key, b);
      identified.push({
        id: key,
        name: m.name,
        role: def.role,
        size: b.getSize(new THREE.Vector3()),
      });
    }
  }

  const hull = meshes.get("hull");
  const stairs = meshes.get("stairs") || meshes.get("stairsAlt");
  if (!hull && !stairs) return null;

  const ship = hull ?? stairs!;

  // Walkable volume = hull ∪ deck props (props sit on starboard of Object_4)
  const shipBox = new THREE.Box3().setFromObject(ship);
  for (const key of ["stairs", "stairsAlt", "wheel", "cannon", "cannonAlt", "chest", "chestAlt"] as const) {
    const b = boxes.get(key);
    if (b) shipBox.union(b);
  }
  // Slight horizontal pad so feet near prop edges stay inside clamp
  const pad = 0.35;
  shipBox.min.x -= pad;
  shipBox.min.z -= pad;
  shipBox.max.x += pad;
  shipBox.max.z += pad;

  // Deck Y = top of hull plate (walkable planks), fallback stairs base
  let deckY = shipBox.min.y + 0.05;
  if (hull) {
    const hb = boxes.get("hull")!;
    deckY = hb.max.y - 0.02; // stand on top of deck plate
  }
  if (stairs) {
    const sb = boxes.get(meshes.has("stairs") ? "stairs" : "stairsAlt")!;
    // Stairs base rests on deck — prefer hull top if lower
    deckY = Math.min(deckY, sb.min.y + 0.04);
    if (hull) {
      deckY = boxes.get("hull")!.max.y - 0.02;
    }
  }

  const stairsBox = stairs
    ? boxes.get(meshes.has("stairs") ? "stairs" : "stairsAlt")!
    : null;
  const stairsHeightM = stairsBox ? stairsBox.getSize(new THREE.Vector3()).y : 0;
  const hullSize = shipBox.getSize(new THREE.Vector3());
  const hullLoaM = Math.max(hullSize.x, hullSize.z);

  const nodes = new Map<DeckPathNodeId, DeckPathNode>();

  // ── Mesh-anchored posts (user-requested props) ───────────────────
  if (stairs && stairsBox) {
    const sb = stairsBox;
    const sx = sb.getSize(new THREE.Vector3());
    const base = new THREE.Vector3((sb.min.x + sb.max.x) * 0.5, deckY + 0.02, 0);
    const top = new THREE.Vector3((sb.min.x + sb.max.x) * 0.5, deckY + 0.02, 0);
    if (sx.z >= sx.x) {
      // Stairs run along Z
      base.z = sb.min.z + sx.z * 0.12;
      top.z = sb.max.z - sx.z * 0.12;
      top.y = deckY + Math.min(stairsHeightM, STAIRS_TARGET_HEIGHT_M) * 0.92;
    } else {
      base.x = sb.min.x + sx.x * 0.12;
      top.x = sb.max.x - sx.x * 0.12;
      base.z = (sb.min.z + sb.max.z) * 0.5;
      top.z = base.z;
      top.y = deckY + Math.min(stairsHeightM, STAIRS_TARGET_HEIGHT_M) * 0.92;
    }
    const stairMeshId: OpenerDeckMeshId = meshes.has("stairs") ? "stairs" : "stairsAlt";
    nodes.set("stairs_base", {
      id: "stairs_base",
      label: "Stairs base",
      feet: base,
      links: ["midship", "stairs_top", "cannon", "chest"],
      meshId: stairMeshId,
    });
    nodes.set("stairs_top", {
      id: "stairs_top",
      label: "Stairs top",
      feet: top,
      links: ["stairs_base", "wheel", "stern", "midship"],
      meshId: stairMeshId,
    });
  }

  if (meshes.has("wheel")) {
    nodes.set("wheel", {
      id: "wheel",
      label: "Steering wheel",
      feet: feetUnderMesh(meshes.get("wheel")!, deckY),
      links: ["stairs_top", "stern", "midship"],
      meshId: "wheel",
    });
  }

  if (meshes.has("cannon")) {
    nodes.set("cannon", {
      id: "cannon",
      label: "Cannon",
      feet: feetUnderMesh(meshes.get("cannon")!, deckY),
      links: ["muster", "midship", "bow", "stairs_base", "cannon_alt"],
      meshId: "cannon",
    });
  }
  if (meshes.has("cannonAlt")) {
    nodes.set("cannon_alt", {
      id: "cannon_alt",
      label: "Cannon (rail)",
      feet: feetUnderMesh(meshes.get("cannonAlt")!, deckY),
      links: ["cannon", "bow", "midship", "stairs_base"],
      meshId: "cannonAlt",
    });
  }

  if (meshes.has("chest")) {
    nodes.set("chest", {
      id: "chest",
      label: "Gold chest",
      feet: feetUnderMesh(meshes.get("chest")!, deckY),
      links: ["muster", "stairs_base", "midship", "bow", "cannon"],
      meshId: "chest",
    });
  } else if (meshes.has("chestAlt")) {
    nodes.set("chest", {
      id: "chest",
      label: "Chest / crate",
      feet: feetUnderMesh(meshes.get("chestAlt")!, deckY),
      links: ["muster", "stairs_base", "midship", "bow"],
      meshId: "chestAlt",
    });
  }

  // Hull hubs from union of **mesh feet** (no UV station table)
  const meshFeet = [...nodes.values()].map((n) => n.feet);
  const centroid = new THREE.Vector3();
  if (meshFeet.length) {
    for (const f of meshFeet) centroid.add(f);
    centroid.multiplyScalar(1 / meshFeet.length);
  } else {
    shipBox.getCenter(centroid);
  }
  centroid.y = deckY + 0.02;

  const longIsX = hullSize.x >= hullSize.z;
  const halfLong = (longIsX ? hullSize.x : hullSize.z) * 0.5;
  const bow = centroid.clone();
  const stern = centroid.clone();
  if (longIsX) {
    bow.x = shipBox.max.x - halfLong * 0.15;
    stern.x = shipBox.min.x + halfLong * 0.15;
  } else {
    bow.z = shipBox.max.z - halfLong * 0.15;
    stern.z = shipBox.min.z + halfLong * 0.15;
  }

  nodes.set("midship", {
    id: "midship",
    label: "Midship",
    feet: centroid.clone(),
    links: ["muster", "bow", "stern", "stairs_base", "stairs_top", "cannon", "cannon_alt", "chest", "wheel"],
  });
  nodes.set("bow", {
    id: "bow",
    label: "Bow",
    feet: bow,
    links: ["midship", "cannon", "cannon_alt", "chest", "muster"],
  });
  nodes.set("stern", {
    id: "stern",
    label: "Stern / cabin",
    feet: stern,
    links: ["midship", "wheel", "stairs_top"],
  });
  nodes.set("muster", {
    id: "muster",
    label: "Muster",
    feet: centroid.clone().lerp(bow, 0.25),
    links: ["midship", "bow", "chest", "cannon", "stairs_base"],
  });

  // Prune links to missing nodes
  for (const n of nodes.values()) {
    n.links = n.links.filter((id) => nodes.has(id));
  }

  // 4 hero slots: chest · cannon · stairs · wheel (iconic deck posts)
  const preferHomes: DeckPathNodeId[] = ["chest", "cannon", "stairs_base", "wheel"];
  const slotHomes: DeckPathNodeId[] = [];
  const used = new Set<string>();
  for (let i = 0; i < 4; i++) {
    let id = preferHomes[i]!;
    if (used.has(id) || !nodes.has(id)) {
      id = (
        ["cannon_alt", "stairs_top", "bow", "midship", "stern", "muster"] as DeckPathNodeId[]
      ).find((x) => !used.has(x) && nodes.has(x))!;
    }
    used.add(id);
    slotHomes.push(id);
  }
  const slotFeet = slotHomes.map((id) => nodes.get(id)!.feet.clone());

  return {
    meshes,
    boxes,
    siScale: 1,
    stairsHeightM,
    hullLoaM,
    deckY,
    nodes,
    slotHomes,
    slotFeet,
    ship,
    shipBox,
    identified,
  };
}

/** BFS on mesh path graph. */
export function pathOnDeck(
  nodes: Map<DeckPathNodeId, DeckPathNode>,
  from: DeckPathNodeId,
  to: DeckPathNodeId,
): DeckPathNodeId[] {
  if (from === to) return [to];
  if (!nodes.has(from) || !nodes.has(to)) return [to];
  const q: DeckPathNodeId[] = [from];
  const prev = new Map<DeckPathNodeId, DeckPathNodeId | null>([[from, null]]);
  while (q.length) {
    const cur = q.shift()!;
    const n = nodes.get(cur)!;
    for (const next of n.links) {
      if (prev.has(next)) continue;
      prev.set(next, cur);
      if (next === to) {
        const out: DeckPathNodeId[] = [to];
        let p: DeckPathNodeId | null | undefined = cur;
        while (p != null) {
          out.unshift(p);
          p = prev.get(p) ?? null;
        }
        return out;
      }
      q.push(next);
    }
  }
  return [to];
}

export function clampToOpenerShip(
  x: number,
  z: number,
  box: THREE.Box3,
  inset = 0.94,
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

const _deckRayOrigin = new THREE.Vector3();
const _deckRayDir = new THREE.Vector3(0, -1, 0);
const _deckFaceN = new THREE.Vector3();

/**
 * Plant Y on ship hull only — prefer largest horizontal hit near deckY.
 * Avoids stairs-rail flicker (alternate tris → visible “shake”).
 */
/**
 * Raycast deck surface under (x,z). Returns world Y for **feet** (root.position.y).
 * @param opts.smooth — when true, limit per-call delta (runtime walk only).
 *   **Never smooth on first spawn** — that trapped heroes near y=0 while deck sat higher.
 */
export function sampleShipDeckY(
  raycaster: THREE.Raycaster,
  ship: THREE.Object3D,
  x: number,
  z: number,
  fromY: number,
  fallback: number,
  opts?: { smooth?: boolean; maxStep?: number },
): number {
  const originY = Math.max(
    Number.isFinite(fromY) ? fromY : fallback,
    fallback,
  ) + 12;
  _deckRayOrigin.set(x, originY, z);
  raycaster.set(_deckRayOrigin, _deckRayDir);
  raycaster.far = 80;
  const hits = raycaster.intersectObject(ship, true);
  let bestY = fallback;
  let bestScore = -1;
  for (const h of hits) {
    const y = h.point.y + 0.02;
    // Reject sky hits and deep under-hull
    if (y > originY - 0.05) continue;
    if (y < fallback - 6) continue;
    // Prefer faces near expected deck band (not mast/rigging)
    const band = 1 - Math.min(1, Math.abs(y - fallback) / 4);
    let flat = 0.5;
    if (h.face) {
      _deckFaceN.copy(h.face.normal).transformDirection(h.object.matrixWorld);
      flat = Math.abs(_deckFaceN.y);
    }
    // Prefer upward-facing surfaces (walkable deck)
    const score = band * 2 + flat * 2;
    if (score > bestScore) {
      bestScore = score;
      bestY = y;
    }
  }
  // Soft clamp only for continuous walk (opts.smooth) — spawn must snap to deck
  const smooth = opts?.smooth === true;
  const maxStep = opts?.maxStep ?? 0.45;
  if (
    smooth &&
    Number.isFinite(fromY) &&
    Math.abs(fromY - fallback) < 2.5 &&
    Math.abs(bestY - fromY) > maxStep
  ) {
    bestY = fromY + Math.sign(bestY - fromY) * maxStep;
  }
  return bestY;
}

/**
 * Plant deploy root so skinned feet sit on deckY.
 * Uses structural bone box (grudge6) when present; else root origin.
 * Call after mixer.update so sole tracks anim.
 */
export function plantRootOnDeckY(
  root: THREE.Object3D,
  deckY: number,
): void {
  root.updateMatrixWorld(true);
  let feetLocalY = 0;
  const bones: THREE.Bone[] = [];
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone);
  });
  if (bones.length) {
    const box = new THREE.Box3();
    const v = new THREE.Vector3();
    for (const b of bones) {
      b.getWorldPosition(v);
      box.expandByPoint(v);
    }
    if (Number.isFinite(box.min.y)) {
      // World feet → local offset relative to root
      const rootWorld = new THREE.Vector3();
      root.getWorldPosition(rootWorld);
      feetLocalY = box.min.y - rootWorld.y;
    }
  }
  // root.position.y is world (parent identity) — set so feetLocalY + pos.y = deckY
  root.position.y = deckY - feetLocalY;
}
