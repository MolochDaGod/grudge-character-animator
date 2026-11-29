/**
 * Load Warlords era environment from project (2).json bake.
 * Layers: environment only. Colliders built separately (DeckCollisionWorld).
 */
import * as THREE from "three";
import {
  WARLORDS_ERA_CONFIG,
  SLOT_META,
  type DeckMeshId,
} from "./WarlordsEraConfig";
import { setSubtreeLayer } from "./layers";
import { createGltfLoader } from "../../../lib/gltfLoader";
import { fitEnvironmentDeckToSi } from "../../../lib/siCharacterFit";
import { buildSkyboxAirshipShots } from "../droneCamera";
import { stripUntexturedBirds } from "../islandsScenePolish";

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
  /** SI drone band — use this, not ad-hoc clamps */
  camBand: SiCamBand;
  manifest: Record<string, unknown> | null;
  /** Water surface Y after SI fit (Acqua*) — fall destination */
  waterY: number;
  /** Island / sand plant points for fauna + off-ship landings */
  islandFeet: THREE.Vector3[];
  /** Palm / harvestable mesh names tagged from scene(2) */
  harvestableNames: string[];
  /** Embedded pirate node names (char1_*) when present in bake */
  embeddedPirateNames: string[];
}

function prepMeshes(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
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
    // Only sky/huge shells skip frustum culling. Disabling cull on *every*
    // mesh + casting shadows from all of them was OOMing WebGL (context loss).
    m.frustumCulled = !isSky;
    m.castShadow = !isSky && worldR < 25;
    m.receiveShadow = !isSky;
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
  /** Manifest CDN envUrl wins when present (full scene(2) bake). */
  const manifestEnv =
    typeof manifest?.envUrl === "string" ? (manifest.envUrl as string) : null;
  const urls = [
    manifestEnv,
    WARLORDS_ERA_CONFIG.envUrl,
    WARLORDS_ERA_CONFIG.envFallback,
    WARLORDS_ERA_CONFIG.envHullFallback,
    "/assets/world/airship/airship.glb",
    "/models/warlords/foundry/warlords_crew_scene.glb",
  ].filter(Boolean) as string[];
  let scene: THREE.Group | null = null;
  for (const u of urls) {
    scene = await tryLoad(u, loader);
    if (scene) {
      // Reject collapsed opener-stub if a fuller candidate remains
      let meshCount = 0;
      scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) meshCount++;
      });
      if (meshCount < 40 && u.includes("warlords_era_scene") && urls.length > 1) {
        console.warn(
          "[WarlordsEraEnv] skipping thin stub",
          u,
          `meshes=${meshCount}`,
        );
        scene = null;
        continue;
      }
      console.info("[WarlordsEraEnv] loaded", u, `meshes≈${meshCount}`);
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
  // Pink / magenta bird decoys + thin untextured billboards in the airship/islands
  // bake — hide immediately (same pass FloatingIslandsCinema uses). Never leave
  // missing mesh layer junk visible on Foundry ?era=warlords.
  const hiddenJunk = stripUntexturedBirds(scene);
  if (hiddenJunk > 0) {
    console.info(
      `[WarlordsEraEnv] hid ${hiddenJunk} pink/missing-mesh decoys (birds/planes)`,
    );
  }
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
  const { deckBox: fittedDeck, deckLengthM: fittedLen } = fitDeckToSI(
    scene,
    deckObjs,
  );
  let deckLengthM = fittedLen;

  // Recompute deck box from anchors only (never full scene / sky)
  const deckBox = new THREE.Box3();
  if (deckObjs.length) {
    for (const m of deckObjs) deckBox.expandByObject(m);
  } else {
    deckBox.copy(fittedDeck);
  }
  // Ensure deck sits at y≈0
  if (!deckBox.isEmpty() && Math.abs(deckBox.min.y) > 0.01) {
    scene.position.y -= deckBox.min.y;
    scene.updateMatrixWorld(true);
    deckBox.makeEmpty();
    if (deckObjs.length) {
      for (const m of deckObjs) deckBox.expandByObject(m);
    } else {
      deckBox.copy(fittedDeck);
      deckBox.translate(new THREE.Vector3(0, -fittedDeck.min.y, 0));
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

  // Camera SSOT: inside skybox, looking at airship + deck crew + 3 pirates
  const shots = buildSkyboxAirshipShots({
    shipCenter,
    deckY,
    shipLengthM: shipLen,
    shipWidthM: shipWid,
    shipHeightM,
    skyRadius,
    humanM: WARLORDS_ERA_CONFIG.pirateLordHeightM,
  });

  const lookAt = shots.lookAt;
  const establish: CamShot = shots.establish;
  const intro: CamShot = shots.intro;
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

  // Playground layers from scene(2): water, islands/sand, palms, embedded pirates
  let waterY = deckY - 12;
  const islandFeet: THREE.Vector3[] = [];
  const harvestableNames: string[] = [];
  const embeddedPirateNames: string[] = [];
  scene.traverse((o) => {
    const n = o.name || "";
    if (/^char1_/i.test(n)) embeddedPirateNames.push(n);
    if (/acqua|water|ocean/i.test(n) && (o as THREE.Mesh).isMesh) {
      const box = new THREE.Box3().setFromObject(o);
      if (!box.isEmpty()) waterY = box.max.y;
      o.userData.warlordsLayer = "water";
    }
    if (/sabbia|sand|isola|island/i.test(n) && (o as THREE.Mesh).isMesh) {
      const box = new THREE.Box3().setFromObject(o);
      if (!box.isEmpty()) {
        const c = box.getCenter(new THREE.Vector3());
        c.y = box.max.y;
        islandFeet.push(c);
        o.userData.warlordsLayer = /isola|island/i.test(n) ? "island" : "sand";
      }
    }
    if (/palma|palm|tree|foglia_palma/i.test(n) && (o as THREE.Mesh).isMesh) {
      harvestableNames.push(n);
      o.userData.warlordsHarvest = "wood";
      o.userData.warlordsLayer = "harvestable";
    }
  });
  if (islandFeet.length === 0) {
    // Fallback: points off the bow for fauna when bake is hull-only
    islandFeet.push(
      deckOrigin.clone().add(new THREE.Vector3(0, waterY - deckY, shipLen * 0.9)),
      deckOrigin.clone().add(new THREE.Vector3(6, waterY - deckY, shipLen * 1.1)),
    );
    for (const p of islandFeet) p.y = Math.max(waterY + 0.3, p.y);
  }

  console.info(
    `[WarlordsEraEnv] SI deck=${deckSize.x.toFixed(1)}x${deckSize.z.toFixed(1)}m LOA≈${shipLen.toFixed(1)}m skyR=${skyRadius.toFixed(0)} waterY=${waterY.toFixed(2)} islands=${islandFeet.length} palms=${harvestableNames.length} embeddedPirates=${embeddedPirateNames.length} cam intro=(${intro.pos.x.toFixed(1)},${intro.pos.y.toFixed(1)},${intro.pos.z.toFixed(1)}) farR=${shots.farRadius.toFixed(1)} nearR=${shots.nearRadius.toFixed(1)} minDist=${shots.minSubjectDist.toFixed(1)}m`,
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
    manifest,
    waterY,
    islandFeet,
    harvestableNames,
    embeddedPirateNames,
  };
}
