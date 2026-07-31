/**
 * Warlords Foundry environment — single airship + islands GLB
 * (`warlords_crew_scene.glb` from D:\Games\Models\scene (1).glb).
 *
 * HARD RULE: camera lives **inside** the skybox on the walkable deck.
 * Never frame the full GLB bbox (sky is ~900u) — that puts the camera outside
 * looking at the dome exterior. Deck anchors + deckBox drive all cinema.
 *
 * Deck SSOT by mesh name (Sketchfab export):
 *   Cube063_65  — helm wheel
 *   Cube012_8   — stairs
 *   Cube001_9   — stairs
 *   Cube029_30  — deck / stairs toward the wheel
 *   Cube011_7   — stairs (must stay visible)
 *   Cube005_2   — captain's room entry (user label cube005_8 → Cube005_*)
 *
 * Scale: fit walkable deck region (not the skybox) so 1.8 m crew read correctly.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetUrl } from "../../config/assets";

const loader = new GLTFLoader();

export const WARLORDS_FOUNDRY_ENV = {
  /**
   * Unified flying airship + floating islands + sky.
   * Same-origin Pages paths first (assets/world kept in deploy) — NOT R2.
   */
  crewScene: "/assets/world/airship/warlords_crew_scene.glb",
  crewSceneLegacy: "/models/warlords/foundry/warlords_crew_scene.glb",
  /** Legacy fallbacks (pre-unified scene) */
  airship: "/assets/world/airship/airship.glb",
  airshipLegacy: "/models/warlords/foundry/airship.glb",
  airshipPort: "/models/warlords/foundry/airship_port.glb",
  floatingIslands: "/models/warlords/foundry/floating_islands.glb",
  plate: "/backgrounds/scene_airship.png",
} as const;

/** Canonical mesh names on the production crew scene */
export const DECK_MESH = {
  wheel: "Cube063_65",
  stairsA: "Cube012_8",
  stairsB: "Cube001_9",
  deckToWheel: "Cube029_30",
  stairsMid: "Cube011_7",
  captainEntry: "Cube005_2",
} as const;

/** Aliases accepted when resolving (case-insensitive contains) */
const MESH_ALIASES: Record<keyof typeof DECK_MESH, string[]> = {
  wheel: ["Cube063_65", "Cube-63_65", "cube063"],
  stairsA: ["Cube012_8", "cube012"],
  stairsB: ["Cube001_9", "Cube1_9", "cube001"],
  deckToWheel: ["Cube029_30", "cube029"],
  stairsMid: ["Cube011_7", "cube011"],
  captainEntry: ["Cube005_2", "Cube005_8", "cube005"],
};

/** Walkable deck length target (m) — human 1.8 m yardstick */
const DECK_TARGET_LENGTH_M = 22;

export type DeckAnchorId = keyof typeof DECK_MESH;

export interface DeckAnchor {
  id: DeckAnchorId;
  meshName: string;
  /** Feet plant on top surface center */
  feet: THREE.Vector3;
  center: THREE.Vector3;
  size: THREE.Vector3;
}

export interface CamShot {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

export interface WarlordsSkyEnv {
  root: THREE.Group;
  ship: THREE.Object3D | null;
  deckOrigin: THREE.Vector3;
  lookAt: THREE.Vector3;
  establish: CamShot;
  intro: CamShot;
  /** Safe deck-orbit radius (clamped — always inside sky) */
  orbitRadius: number;
  /** Safe deck-orbit height above deck origin */
  orbitHeight: number;
  /**
   * Walkable deck AABB only — NEVER the full scene/skybox.
   * Cinema orbit + far-plane scale must use this.
   */
  shipBox: THREE.Box3;
  /** Alias of shipBox (deck-only) for callers that want explicit naming */
  deckBox: THREE.Box3;
  /** Approximate sky dome radius after fit (for camera.far only) */
  skyRadius: number;
  /** Resolved deck anchors after SI fit */
  anchors: Map<DeckAnchorId, DeckAnchor>;
  /** 4 crew slot world positions (feet) — wheel → deck → mid stairs → captain */
  slotFeet: THREE.Vector3[];
  /** Slot labels for UI */
  slotMeta: { id: string; label: string; role: string }[];
}

const CINEMA_VFOV_DEG = 42;
/**
 * Hard caps — sky safety + aerial band matching ref stills:
 *   NEAR (download 2.png) ≈ 7–10 m radius, ship fills frame
 *   FAR  (download 1.png) ≈ 14–22 m radius, ship among islands
 */
const ORBIT_RADIUS_MIN = 6;
const ORBIT_RADIUS_MAX = 22;
const ORBIT_HEIGHT_MIN = 2.0;
const ORBIT_HEIGHT_MAX = 9.5;

function prep(root: THREE.Object3D): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

/** Name/heuristic: sky dome, cloud sphere, environment cage. */
function looksLikeSkyMesh(o: THREE.Object3D, size: THREE.Vector3, deckSpan: number): boolean {
  const n = (o.name || "").toLowerCase();
  if (/sky|cloud|atmos|dome|environ|background|hdr|cubemap|sphere|skydome|skybox/.test(n)) {
    return true;
  }
  // Huge relative to deck (sky is often 20–50× deck span in the source GLB)
  const maxDim = Math.max(size.x, size.y, size.z);
  if (deckSpan > 0.01 && maxDim > deckSpan * 4.5) return true;
  if (maxDim > 120) return true;
  return false;
}

/**
 * Force sky shells to render from the **inside** (BackSide / DoubleSide).
 * FrontSide sky is the classic “camera looking at outside of skybox” failure.
 */
function prepareSkyMeshes(root: THREE.Object3D, deckSpan: number): {
  skyMeshes: THREE.Object3D[];
  skyRadius: number;
} {
  const skyMeshes: THREE.Object3D[] = [];
  let skyRadius = Math.max(deckSpan * 8, 80);

  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const box = new THREE.Box3().setFromObject(mesh);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    if (!looksLikeSkyMesh(mesh, size, deckSpan)) return;

    skyMeshes.push(mesh);
    const r = Math.max(size.x, size.y, size.z) * 0.5;
    if (Number.isFinite(r) && r > skyRadius) skyRadius = r;

    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    // Keep sky centered on origin after deck fit (root already centered on deck)
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m) continue;
      m.side = THREE.BackSide;
      m.depthWrite = false;
      // Avoid fog darkening the entire sky cage
      (m as THREE.MeshStandardMaterial).fog = false;
      m.needsUpdate = true;
    }
  });

  return { skyMeshes, skyRadius };
}

/** Deck-only AABB from anchors (preferred) or mesh exclude-sky. */
function measureDeckBox(
  root: THREE.Object3D,
  anchors: Map<DeckAnchorId, DeckAnchor>,
): THREE.Box3 {
  const deckBox = new THREE.Box3();
  let any = false;
  for (const a of anchors.values()) {
    const half = a.size.clone().multiplyScalar(0.5);
    const b = new THREE.Box3(a.center.clone().sub(half), a.center.clone().add(half));
    // Include feet plant surface
    b.expandByPoint(a.feet);
    if (!any) {
      deckBox.copy(b);
      any = true;
    } else deckBox.union(b);
  }
  if (any) return deckBox;

  // Fallback: union meshes that are NOT sky
  root.updateMatrixWorld(true);
  const full = new THREE.Box3().setFromObject(root);
  const fullSize = full.getSize(new THREE.Vector3());
  const roughSpan = Math.max(fullSize.x, fullSize.z, 1);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const box = new THREE.Box3().setFromObject(mesh);
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    if (looksLikeSkyMesh(mesh, size, roughSpan * 0.05)) return;
    if (!any) {
      deckBox.copy(box);
      any = true;
    } else deckBox.union(box);
  });
  if (!any) return full;
  return deckBox;
}

/** Force critical stair / entry meshes visible (no accidental hide). */
function ensureLandmarkVisibility(root: THREE.Object3D): void {
  const mustSee = new Set(
    Object.values(DECK_MESH).map((n) => n.toLowerCase()),
  );
  root.traverse((o) => {
    const n = (o.name || "").toLowerCase();
    if (!n) return;
    for (const key of mustSee) {
      if (n === key.toLowerCase() || n.includes(key.replace(/_/g, "").toLowerCase())) {
        o.visible = true;
        o.traverse((c) => {
          c.visible = true;
        });
      }
    }
  });
}

function findByAliases(
  root: THREE.Object3D,
  aliases: string[],
): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  const lower = aliases.map((a) => a.toLowerCase());
  root.traverse((o) => {
    if (found || !o.name) return;
    const n = o.name.toLowerCase();
    for (const a of lower) {
      if (n === a || n.includes(a.replace(/_/g, ""))) {
        found = o;
        return;
      }
    }
  });
  return found;
}

function boxFeet(obj: THREE.Object3D): {
  feet: THREE.Vector3;
  center: THREE.Vector3;
  size: THREE.Vector3;
  box: THREE.Box3;
} {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  // Plant on top surface (deck planks / stair tread), not volume center
  const feet = new THREE.Vector3(center.x, box.max.y + 0.02, center.z);
  return { feet, center, size, box };
}

function resolveAnchors(root: THREE.Object3D): Map<DeckAnchorId, DeckAnchor> {
  const map = new Map<DeckAnchorId, DeckAnchor>();
  for (const id of Object.keys(DECK_MESH) as DeckAnchorId[]) {
    const meshName = DECK_MESH[id];
    const obj = findByAliases(root, MESH_ALIASES[id]);
    if (!obj) {
      console.warn(`[WarlordsSkyEnv] missing deck mesh ${meshName} (${id})`);
      continue;
    }
    const { feet, center, size } = boxFeet(obj);
    map.set(id, { id, meshName: obj.name || meshName, feet, center, size });
  }
  return map;
}

/**
 * Scale + ground so the walkable deck region (union of anchors) has
 * longest XZ span ≈ DECK_TARGET_LENGTH_M. Full scene (islands/sky) scales with it.
 */
function fitDeckRegion(
  root: THREE.Object3D,
  anchors: Map<DeckAnchorId, DeckAnchor>,
): THREE.Box3 {
  const deckBox = new THREE.Box3();
  let any = false;
  for (const a of anchors.values()) {
    // Rebuild from current feet/size estimate
    const half = a.size.clone().multiplyScalar(0.5);
    const min = a.center.clone().sub(half);
    const max = a.center.clone().add(half);
    const b = new THREE.Box3(min, max);
    if (!any) {
      deckBox.copy(b);
      any = true;
    } else {
      deckBox.union(b);
    }
  }
  if (!any) {
    root.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(root);
  }

  const size = deckBox.getSize(new THREE.Vector3());
  const basis = Math.max(size.x, size.z, 0.001);
  const s = DECK_TARGET_LENGTH_M / basis;
  root.scale.multiplyScalar(s);

  root.updateMatrixWorld(true);
  // Re-measure deck after scale
  const reAnchors = resolveAnchors(root);
  const deck2 = new THREE.Box3();
  let any2 = false;
  for (const a of reAnchors.values()) {
    const half = a.size.clone().multiplyScalar(0.5);
    const b = new THREE.Box3(a.center.clone().sub(half), a.center.clone().add(half));
    if (!any2) {
      deck2.copy(b);
      any2 = true;
    } else deck2.union(b);
  }
  const c = deck2.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  // Ground so lowest deck feet sit near y=0
  let minFeetY = Infinity;
  for (const a of resolveAnchors(root).values()) {
    minFeetY = Math.min(minFeetY, a.feet.y);
  }
  if (Number.isFinite(minFeetY)) {
    root.position.y -= minFeetY;
  }

  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root);
}

/**
 * Cinema cameras **on deck, inside the sky**.
 * Distances capped to ORBIT_* so a 900-unit sky shell never pulls the cam outside.
 */
function cameraFromDeck(
  anchors: Map<DeckAnchorId, DeckAnchor>,
  deckBox: THREE.Box3,
): {
  deckOrigin: THREE.Vector3;
  lookAt: THREE.Vector3;
  establish: CamShot;
  intro: CamShot;
  orbitRadius: number;
  orbitHeight: number;
} {
  const wheel = anchors.get("wheel");
  const mid = anchors.get("stairsMid") ?? anchors.get("deckToWheel");
  const cap = anchors.get("captainEntry");
  const deck = anchors.get("deckToWheel");

  const pts = [...anchors.values()].map((a) => a.feet);
  const origin = new THREE.Vector3();
  if (pts.length) {
    for (const p of pts) origin.add(p);
    origin.multiplyScalar(1 / pts.length);
  } else {
    origin.copy(deckBox.getCenter(new THREE.Vector3()));
  }

  // Prefer mid-deck look (between captain stairs and wheel) — eye height on crew
  const look = (mid?.feet ?? deck?.feet ?? wheel?.feet ?? origin).clone();
  look.y += 1.15;

  const deckSize = deckBox.getSize(new THREE.Vector3());
  const span = THREE.MathUtils.clamp(
    Math.max(deckSize.x, deckSize.z, 8),
    8,
    DECK_TARGET_LENGTH_M + 4,
  );
  const deckY = origin.y;

  // Tight cinema on deck — never skybox-scale
  const orbitRadius = THREE.MathUtils.clamp(span * 0.48, ORBIT_RADIUS_MIN, ORBIT_RADIUS_MAX);
  const orbitHeight = THREE.MathUtils.clamp(span * 0.22 + 1.8, ORBIT_HEIGHT_MIN, ORBIT_HEIGHT_MAX);

  // Frame along deck axis looking toward wheel
  const wheelZ = wheel?.feet.z ?? origin.z - 4;
  const towardWheel = wheelZ < origin.z ? -1 : 1;

  // Establish: three-quarter on quarterdeck, looking past mid-stairs to helm
  const establish: CamShot = {
    pos: new THREE.Vector3(
      origin.x + orbitRadius * 0.35,
      deckY + orbitHeight * 0.92,
      origin.z - towardWheel * orbitRadius * 0.72,
    ),
    look: look.clone(),
  };

  // Intro: start slightly elevated still *over the deck* (not outside sky),
  // then cinema settles to establish — never 2× radius outside the shell
  const capPos = cap?.feet ?? mid?.feet ?? origin;
  const intro: CamShot = {
    pos: new THREE.Vector3(
      capPos.x + orbitRadius * 0.15,
      deckY + orbitHeight * 1.15,
      capPos.z - towardWheel * orbitRadius * 0.55,
    ),
    look: new THREE.Vector3(
      (wheel?.feet.x ?? origin.x),
      deckY + 1.35,
      (wheel?.feet.z ?? origin.z),
    ),
  };

  return {
    deckOrigin: origin.clone(),
    lookAt: look,
    establish,
    intro,
    orbitRadius,
    orbitHeight,
  };
}

/** Slot order: helm → quarterdeck → mid stairs (Cube011) → captain entry */
const SLOT_ANCHOR_ORDER: DeckAnchorId[] = [
  "wheel",
  "deckToWheel",
  "stairsMid",
  "captainEntry",
];

export const SLOT_STATION_META = [
  { id: "wheel", label: "Helm", role: "At the wheel" },
  { id: "deck", label: "Quarterdeck", role: "Deck · stairs to helm" },
  { id: "stairs", label: "Mid stairs", role: "Stairs (Cube011)" },
  { id: "captain", label: "Captain's door", role: "Entry to captain's room" },
] as const;

function buildSlotFeet(anchors: Map<DeckAnchorId, DeckAnchor>): THREE.Vector3[] {
  const fallback = [
    new THREE.Vector3(-4, 0.05, 0),
    new THREE.Vector3(-1.2, 0.05, 0),
    new THREE.Vector3(1.2, 0.05, 0),
    new THREE.Vector3(3.5, 0.05, 0),
  ];
  return SLOT_ANCHOR_ORDER.map((id, i) => {
    const a = anchors.get(id);
    if (a) return a.feet.clone();
    // Stairs A as backup for mid stairs
    if (id === "stairsMid") {
      const alt = anchors.get("stairsA") ?? anchors.get("stairsB");
      if (alt) return alt.feet.clone();
    }
    return fallback[i]!.clone();
  });
}

async function tryLoad(path: string): Promise<THREE.Group | null> {
  // Prefer same-origin first. Never rely solely on CDN rewrite for foundry GLBs
  // (LoadingManager would send /models/warlords/foundry → R2 404).
  const candidates = [
    path,
    // Absolute same-origin (avoids relative base issues in nested routes)
    typeof window !== "undefined" ? new URL(path, window.location.origin).href : path,
  ];
  // Only try CDN for non-foundry / non-world paths
  if (!path.startsWith("/assets/world/") && !path.startsWith("/models/warlords/foundry/")) {
    candidates.push(assetUrl(path), `https://assets.grudge-studio.com${path}`);
  }
  for (const url of candidates) {
    try {
      const gltf = await loader.loadAsync(url);
      const g = gltf.scene as THREE.Group;
      prep(g);
      console.info("[WarlordsSkyEnv] loaded", path, "via", url);
      return g;
    } catch (e) {
      console.warn("[WarlordsSkyEnv] fail", url, e);
    }
  }
  return null;
}

/**
 * Load unified Warlords crew scene; return SI-scaled env + deck anchors + slot feet.
 */
export async function loadWarlordsSkyEnv(): Promise<WarlordsSkyEnv> {
  const root = new THREE.Group();
  root.name = "WarlordsSkyEnv";

  let ship =
    (await tryLoad(WARLORDS_FOUNDRY_ENV.crewScene)) ||
    (await tryLoad(WARLORDS_FOUNDRY_ENV.crewSceneLegacy)) ||
    (await tryLoad(WARLORDS_FOUNDRY_ENV.airship)) ||
    (await tryLoad(WARLORDS_FOUNDRY_ENV.airshipLegacy)) ||
    (await tryLoad(WARLORDS_FOUNDRY_ENV.airshipPort));

  let shipBox = new THREE.Box3(
    new THREE.Vector3(-8, 0, -4),
    new THREE.Vector3(8, 6, 4),
  );
  let anchors = new Map<DeckAnchorId, DeckAnchor>();

  let skyRadius = 120;

  if (ship) {
    ensureLandmarkVisibility(ship);
    anchors = resolveAnchors(ship);

    // Pre-fit deck span estimate for sky detection (pre-scale)
    const preDeck = measureDeckBox(ship, anchors);
    const preSpan = Math.max(
      preDeck.getSize(new THREE.Vector3()).x,
      preDeck.getSize(new THREE.Vector3()).z,
      1,
    );
    // Flip sky materials BEFORE scale so exterior never reads as “the scene”
    prepareSkyMeshes(ship, preSpan);

    if (anchors.size >= 2) {
      fitDeckRegion(ship, anchors);
      anchors = resolveAnchors(ship);
      ensureLandmarkVisibility(ship);
    } else {
      // Legacy airship: fit deck-ish XZ to ~18 m (exclude sky from basis)
      ship.updateMatrixWorld(true);
      const deckish = measureDeckBox(ship, anchors);
      const size = deckish.getSize(new THREE.Vector3());
      const basis = Math.max(size.x, size.z, 0.001);
      ship.scale.multiplyScalar(18 / basis);
      ship.updateMatrixWorld(true);
      const deck2 = measureDeckBox(ship, resolveAnchors(ship));
      const c = deck2.getCenter(new THREE.Vector3());
      ship.position.x -= c.x;
      ship.position.z -= c.z;
      ship.position.y -= deck2.min.y;
      ship.updateMatrixWorld(true);
    }

    root.add(ship);
    anchors = resolveAnchors(ship);
    shipBox = measureDeckBox(ship, anchors);
    const postSpan = Math.max(
      shipBox.getSize(new THREE.Vector3()).x,
      shipBox.getSize(new THREE.Vector3()).z,
      DECK_TARGET_LENGTH_M,
    );
    const sky = prepareSkyMeshes(ship, postSpan);
    skyRadius = sky.skyRadius;
    if (sky.skyMeshes.length) {
      console.info(
        `[WarlordsSkyEnv] sky shells (BackSide, inside-cam): ${sky.skyMeshes.length}, r≈${skyRadius.toFixed(1)}`,
      );
    }
  } else {
    console.warn(
      "[WarlordsSkyEnv] No crew scene GLB under /models/warlords/foundry/warlords_crew_scene.glb",
    );
  }

  // Optional islands only if using legacy ship (unified scene already has islands)
  if (ship && anchors.size < 2) {
    const islands = await tryLoad(WARLORDS_FOUNDRY_ENV.floatingIslands);
    if (islands) {
      islands.updateMatrixWorld(true);
      let ib = new THREE.Box3().setFromObject(islands);
      const isz = ib.getSize(new THREE.Vector3());
      const im = Math.max(isz.x, isz.y, isz.z, 0.001);
      islands.scale.multiplyScalar(55 / im);
      islands.updateMatrixWorld(true);
      ib = new THREE.Box3().setFromObject(islands);
      const ic = ib.getCenter(new THREE.Vector3());
      // Islands stay *below/around* the ship, never used for camera orbit
      islands.position.set(-ic.x, -4 - ib.min.y, -28 - ic.z);
      root.add(islands);
    }
  }

  anchors = resolveAnchors(ship ?? root);
  shipBox = measureDeckBox(ship ?? root, anchors);
  const cams = cameraFromDeck(anchors, shipBox);
  const slotFeet = buildSlotFeet(anchors);

  return {
    root,
    ship,
    deckOrigin: cams.deckOrigin,
    lookAt: cams.lookAt,
    establish: cams.establish,
    intro: cams.intro,
    orbitRadius: cams.orbitRadius,
    orbitHeight: cams.orbitHeight,
    shipBox,
    deckBox: shipBox.clone(),
    skyRadius,
    anchors,
    slotFeet,
    slotMeta: SLOT_STATION_META.map((s) => ({ ...s })),
  };
}

/** Public helpers for cinema (cap orbit so cam stays inside sky). */
export const WARLORDS_CINEMA_LIMITS = {
  orbitRadiusMin: ORBIT_RADIUS_MIN,
  orbitRadiusMax: ORBIT_RADIUS_MAX,
  orbitHeightMin: ORBIT_HEIGHT_MIN,
  orbitHeightMax: ORBIT_HEIGHT_MAX,
} as const;
