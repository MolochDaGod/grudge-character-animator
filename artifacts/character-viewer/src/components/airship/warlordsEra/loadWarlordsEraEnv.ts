/**
 * Load Warlords era environment from project (2).json bake.
 * Layers: environment only. Colliders built separately (DeckCollisionWorld).
 */
import * as THREE from "three";
import {
  WARLORDS_ERA_CONFIG,
  SCENE_ASSET_CACHE_V,
  SLOT_META,
  type DeckMeshId,
} from "./WarlordsEraConfig";
import { setSubtreeLayer } from "./layers";
import { createGltfLoader } from "../../../lib/gltfLoader";
import { fitEnvironmentDeckToSi } from "../../../lib/siCharacterFit";
import { buildSkyboxAirshipShots } from "../droneCamera";
import {
  buildProject4SiCamera,
  type SiLockedCamera,
} from "./project4Camera";

export interface DeckAnchor {
  id: DeckMeshId;
  meshName: string;
  feet: THREE.Vector3;
  center: THREE.Vector3;
  size: THREE.Vector3;
}

export interface CamShot {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

export interface SiCamBand {
  nearRadius: number;
  farRadius: number;
  nearHeight: number;
  farHeight: number;
  minHeight: number;
  maxHeight: number;
  maxRadius: number;
  minSubjectDist: number;
  deckY: number;
}

export interface WarlordsEraEnv {
  root: THREE.Group;
  ship: THREE.Object3D;
  anchors: Map<DeckMeshId, DeckAnchor>;
  slotFeet: THREE.Vector3[];
  slotMeta: typeof SLOT_META;
  deckBox: THREE.Box3;
  shipBox: THREE.Box3;
  skyRadius: number;
  orbitRadius: number;
  orbitHeight: number;
  establish: CamShot;
  intro: CamShot;
  lookAt: THREE.Vector3;
  deckOrigin: THREE.Vector3;
  /** SI drone band — only for optional micro-drift; primary is lockedCam */
  camBand: SiCamBand;
  /**
   * HARD SSOT camera from project (4).json / scene (4) — mapped into SI.
   * Runtime MUST use this, not invent orbit framing.
   */
  lockedCam: SiLockedCamera;
  /** SI scale applied to env root (authoring → meters) */
  siScale: number;
  /** root.position.y after ground (authoring → SI) */
  siYOffset: number;
  manifest: Record<string, unknown> | null;
}

function prepMeshes(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false; // sky + large hull must not pop
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    // World-space size after SI scale (approx via sphere)
    let worldR = 0;
    try {
      if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
      const s = m.geometry.boundingSphere;
      if (s) {
        const sc = m.getWorldScale(new THREE.Vector3());
        worldR = s.radius * Math.max(sc.x, sc.y, sc.z);
      }
    } catch {
      /* ignore */
    }
    const isSky =
      /sky|dome|cloud|atmosphere|background|horizon|env_sphere|skysphere/i.test(
        m.name,
      ) || worldR > 40;
    for (const mat of mats) {
      if (!mat) continue;
      const sm = mat as THREE.MeshStandardMaterial;
      if (sm.map) sm.map.colorSpace = THREE.SRGBColorSpace;
      // Camera lives *inside* skybox — paint interior of dome
      if (isSky) {
        sm.side = THREE.BackSide;
        sm.depthWrite = false;
        m.castShadow = false;
        m.receiveShadow = false;
        m.renderOrder = -10;
      }
    }
  });
}

function findMesh(
  root: THREE.Object3D,
  aliases: string[],
): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  const lower = aliases.map((a) => a.toLowerCase());
  root.traverse((o) => {
    if (found || !o.name) return;
    const n = o.name.toLowerCase();
    if (lower.some((a) => n === a || n.includes(a))) found = o;
  });
  return found;
}

function fitDeckToSI(root: THREE.Object3D, deckMeshes: THREE.Object3D[]): {
  deckBox: THREE.Box3;
  scale: number;
  deckLengthM: number;
} {
  // SI: deck longest ≈ deckTargetLengthM (~22 m) so 2 m pirates read correctly.
  // Scene GLB includes ~900-unit sky shell — NEVER use full root AABB.
  const r = fitEnvironmentDeckToSi(root, {
    targetLengthM: WARLORDS_ERA_CONFIG.deckTargetLengthM,
    deckMeshes: deckMeshes.length ? deckMeshes : undefined,
    humanHeightM: WARLORDS_ERA_CONFIG.humanHeightM,
    label: "warlords_era_scene",
  });
  return { deckBox: r.deckBox, scale: r.scale, deckLengthM: r.deckLengthM };
}

async function tryLoad(
  url: string,
  loader: Awaited<ReturnType<typeof createGltfLoader>>,
): Promise<THREE.Group | null> {
  try {
    const gltf = await loader.loadAsync(url);
    return gltf.scene as THREE.Group;
  } catch (e) {
    console.warn("[WarlordsEraEnv] load fail", url, e);
    return null;
  }
}

/** Procedural deck fallback so the hub never hard-crashes if CDN bake is missing. */
function buildProceduralDeck(): THREE.Group {
  const g = new THREE.Group();
  g.name = "procedural_deck_fallback";
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a22, roughness: 0.85 }),
  );
  deck.name = "Cube063_65";
  deck.position.set(0, 0, -3);
  g.add(deck);
  const q = deck.clone();
  q.name = "Cube029_30";
  q.position.set(0, 0, 0);
  q.scale.set(0.9, 1, 0.7);
  g.add(q);
  const fore = deck.clone();
  fore.name = "Cube012_8";
  fore.position.set(0, 0, 3);
  fore.scale.set(0.7, 1, 0.5);
  g.add(fore);
  const mid = deck.clone();
  mid.name = "Cube011_7";
  mid.position.set(0, 0.15, 1);
  mid.scale.set(0.5, 1, 0.35);
  g.add(mid);
  const door = deck.clone();
  door.name = "Cube005_2";
  door.position.set(0, 0.4, 1.5);
  door.scale.set(0.35, 2, 0.2);
  g.add(door);
  const aft = deck.clone();
  aft.name = "Cube001_9";
  aft.position.set(0, 0, 4.2);
  aft.scale.set(0.55, 1, 0.4);
  g.add(aft);
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(18.2, 0.8, 0.15),
    new THREE.MeshStandardMaterial({ color: 0x3a2818 }),
  );
  rail.position.set(0, 0.55, 0.9);
  g.add(rail);
  console.warn("[WarlordsEraEnv] using procedural deck fallback");
  return g;
}

export async function loadWarlordsEraEnv(): Promise<WarlordsEraEnv> {
  let manifest: Record<string, unknown> | null = null;
  try {
    const res = await fetch(WARLORDS_ERA_CONFIG.manifestUrl);
    if (res.ok) manifest = (await res.json()) as Record<string, unknown>;
  } catch {
    /* optional */
  }

  const loader = await createGltfLoader();
  const v = SCENE_ASSET_CACHE_V;
  const urls = [
    WARLORDS_ERA_CONFIG.envUrl,
    WARLORDS_ERA_CONFIG.envFallback,
    WARLORDS_ERA_CONFIG.envHullFallback,
    `/assets/world/airship/airship.glb?v=${v}`,
    `/assets/world/airship/warlords_crew_scene.glb?v=${v}`,
    `/models/warlords/foundry/warlords_crew_scene.glb?v=${v}`,
  ];
  let scene: THREE.Group | null = null;
  for (const u of urls) {
    scene = await tryLoad(u, loader);
    if (scene) {
      console.info("[WarlordsEraEnv] loaded", u);
      break;
    }
  }
  if (!scene) {
    scene = buildProceduralDeck();
  }

  const root = new THREE.Group();
  root.name = "WarlordsEraEnv";
  root.add(scene);
  prepMeshes(scene);
  setSubtreeLayer(scene, "environment");

  // Resolve deck anchor meshes
  const deckObjs: THREE.Object3D[] = [];
  const anchors = new Map<DeckMeshId, DeckAnchor>();
  for (const [id, meshName] of Object.entries(WARLORDS_ERA_CONFIG.deckMeshes) as [
    DeckMeshId,
    string,
  ][]) {
    const mesh = findMesh(scene, [meshName, meshName.split("_")[0]!]);
    if (!mesh) {
      console.warn("[WarlordsEraEnv] missing deck mesh", id, meshName);
      continue;
    }
    deckObjs.push(mesh);
  }

  // Scale deck to SI (~22 m LOA) relative to 2 m pirates — excludes sky shell
  const {
    deckBox: fittedDeck,
    deckLengthM: fittedLen,
    scale: siScaleApplied,
  } = fitDeckToSI(scene, deckObjs);
  let deckLengthM = fittedLen;
  // yOffset after ground: scene.position.y is set below when we lift deck to 0

  // Recompute deck box from anchors only (never full scene / sky)
  const deckBox = new THREE.Box3();
  if (deckObjs.length) {
    for (const m of deckObjs) deckBox.expandByObject(m);
  } else {
    deckBox.copy(fittedDeck);
  }
  // Ensure deck sits at y≈0 — track yOffset for camera SSOT map
  let siYOffset = scene.position.y;
  if (!deckBox.isEmpty() && Math.abs(deckBox.min.y) > 0.01) {
    const dy = deckBox.min.y;
    scene.position.y -= dy;
    siYOffset = scene.position.y;
    scene.updateMatrixWorld(true);
    deckBox.makeEmpty();
    if (deckObjs.length) {
      for (const m of deckObjs) deckBox.expandByObject(m);
    } else {
      deckBox.copy(fittedDeck);
      deckBox.translate(new THREE.Vector3(0, -dy, 0));
    }
  }

  for (const [id, meshName] of Object.entries(WARLORDS_ERA_CONFIG.deckMeshes) as [
    DeckMeshId,
    string,
  ][]) {
    const mesh = findMesh(scene, [meshName]);
    if (!mesh) continue;
    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // Feet on top of deck plank
    const feet = center.clone();
    feet.y = box.max.y;
    anchors.set(id, { id, meshName: mesh.name, feet, center, size });
  }

  const slotFeet: THREE.Vector3[] = [];
  for (const id of WARLORDS_ERA_CONFIG.slotOrder) {
    const a = anchors.get(id);
    if (a) slotFeet.push(a.feet.clone());
    else {
      const c = deckBox.getCenter(new THREE.Vector3());
      c.y = deckBox.max.y;
      slotFeet.push(c);
    }
  }
  // Spread slightly so 4 heroes don't stack (SI metres)
  for (let i = 0; i < slotFeet.length; i++) {
    slotFeet[i]!.x += (i - 1.5) * 0.55;
  }

  const deckY = deckBox.isEmpty() ? 0 : deckBox.max.y;
  const deckSize = deckBox.getSize(new THREE.Vector3());
  const deckOrigin = deckBox.getCenter(new THREE.Vector3());
  deckOrigin.y = deckY;

  // Full env bounds (sky shell + hull) — camera must stay inside sky, outside hull
  scene.updateMatrixWorld(true);
  const full = new THREE.Box3().setFromObject(scene);
  const fullSize = full.getSize(new THREE.Vector3());
  // Prefer ship/deck as subject center (not sky centroid)
  const shipCenter = deckOrigin.clone();
  shipCenter.y = deckY + Math.max(deckSize.y, 1.5) * 0.35;

  // Ship hull height estimate (deck footprint only — not sky shell)
  const shipHeightM = Math.max(
    deckSize.y * 2.2,
    WARLORDS_ERA_CONFIG.pirateLordHeightM * 4,
    6,
  );
  const shipLen = Math.max(deckLengthM || 0, deckSize.z, deckSize.x, 16);
  const shipWid = Math.min(deckSize.x, deckSize.z) || 8;
  deckLengthM = shipLen;

  // Sky radius: half of largest full-scene axis after SI (dome), with floor
  const skyRadius = Math.max(
    Math.max(fullSize.x, fullSize.y, fullSize.z) * 0.48,
    shipLen * 4.5,
    60,
  );

  // Fallback orbit band only (micro-breathe) — NOT primary framing
  const shots = buildSkyboxAirshipShots({
    shipCenter,
    deckY,
    shipLengthM: shipLen,
    shipWidthM: shipWid,
    shipHeightM,
    skyRadius,
    humanM: WARLORDS_ERA_CONFIG.pirateLordHeightM,
  });

  // HARD SSOT: project (4) deck camera only — map SI then re-anchor to measured midship
  const deckMidship = deckOrigin.clone();
  // Aim at chest height on mid-deck (heroes ~1.8 m)
  deckMidship.y = deckY + WARLORDS_ERA_CONFIG.humanHeightM * 0.55;
  const lockedCam = buildProject4SiCamera(
    siScaleApplied,
    siYOffset,
    deckMidship,
  );

  const lookAt = lockedCam.lookAt.clone();
  const establish: CamShot = {
    pos: lockedCam.position.clone(),
    look: lockedCam.lookAt.clone(),
  };
  const intro: CamShot = {
    pos: lockedCam.position.clone(),
    look: lockedCam.lookAt.clone(),
  };
  const orbitRadius = shots.farRadius;
  const orbitHeight = shots.farHeight;
  const camBand: SiCamBand = {
    nearRadius: shots.nearRadius,
    farRadius: shots.farRadius,
    nearHeight: shots.nearHeight,
    farHeight: shots.farHeight,
    minHeight: shots.minHeight,
    maxHeight: shots.maxHeight,
    maxRadius: shots.maxRadius,
    minSubjectDist: shots.minSubjectDist,
    deckY,
  };

  console.info(
    `[WarlordsEraEnv] PROJECT4 CAM SSOT pos=(${lockedCam.position.x.toFixed(2)},${lockedCam.position.y.toFixed(2)},${lockedCam.position.z.toFixed(2)}) look=(${lockedCam.lookAt.x.toFixed(2)},${lockedCam.lookAt.y.toFixed(2)},${lockedCam.lookAt.z.toFixed(2)}) scale×${siScaleApplied.toFixed(4)} yOff=${siYOffset.toFixed(2)} deck=${deckSize.x.toFixed(1)}x${deckSize.z.toFixed(1)}m`,
  );

  return {
    root,
    ship: scene,
    anchors,
    slotFeet,
    slotMeta: SLOT_META,
    deckBox: deckBox.clone(),
    shipBox: deckBox.clone(),
    skyRadius,
    orbitRadius,
    orbitHeight,
    establish,
    intro,
    lookAt,
    deckOrigin,
    camBand,
    lockedCam,
    siScale: siScaleApplied,
    siYOffset,
    manifest,
  };
}
