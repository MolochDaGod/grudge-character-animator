/**
 * Warlords Foundry environment — YOUR downloaded scene assets, not procedural boxes.
 *
 * Sources (author machine → public/models/warlords/foundry/):
 *   D:\Games\Models\airship.glb
 *   D:\Games\Models\airship_port.glb
 *   D:\Games\Models\interdimensional_floating_islands.glb
 *
 * Plate: /backgrounds/scene_airship.png (Puter GrudgeWar "The Grudge")
 */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetUrl } from "../../config/assets";

const loader = new GLTFLoader();

export const WARLORDS_FOUNDRY_ENV = {
  airship: "/models/warlords/foundry/airship.glb",
  airshipPort: "/models/warlords/foundry/airship_port.glb",
  floatingIslands: "/models/warlords/foundry/floating_islands.glb",
  plate: "/backgrounds/scene_airship.png",
} as const;

function fitRoot(root: THREE.Object3D, targetMaxDim: number): number {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const max = Math.max(size.x, size.y, size.z, 0.001);
  const s = targetMaxDim / max;
  root.scale.multiplyScalar(s);
  root.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(root);
  const c = box2.getCenter(new THREE.Vector3());
  root.position.sub(c);
  // feet / deck toward y=0
  root.updateMatrixWorld(true);
  const box3 = new THREE.Box3().setFromObject(root);
  root.position.y -= box3.min.y;
  return s;
}

function prep(root: THREE.Object3D): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

async function tryLoad(path: string): Promise<THREE.Group | null> {
  const candidates = [
    path,
    assetUrl(path),
    `https://assets.grudge-studio.com${path}`,
  ];
  for (const url of candidates) {
    try {
      const gltf = await loader.loadAsync(url);
      const g = gltf.scene as THREE.Group;
      prep(g);
      return g;
    } catch {
      /* next */
    }
  }
  return null;
}

export interface WarlordsSkyEnv {
  root: THREE.Group;
  /** Approximate deck center for crew placement (world) */
  deckOrigin: THREE.Vector3;
  /** Preferred establish look-at */
  lookAt: THREE.Vector3;
}

/**
 * Load flying airship + floating islands environment.
 * Prefer airship_port (bigger scene), fall back to airship alone.
 */
export async function loadWarlordsSkyEnv(): Promise<WarlordsSkyEnv> {
  const root = new THREE.Group();
  root.name = "WarlordsSkyEnv";

  // Floating islands — far background shelves
  const islands = await tryLoad(WARLORDS_FOUNDRY_ENV.floatingIslands);
  if (islands) {
    fitRoot(islands, 48);
    islands.position.set(0, -2, -18);
    islands.rotation.y = 0.35;
    root.add(islands);
  }

  // Prefer lighter airship.glb (CF Pages ≤25MB). Port is R2-only when optimized.
  let ship = await tryLoad(WARLORDS_FOUNDRY_ENV.airship);
  let shipDim = 16;
  if (!ship) {
    ship = await tryLoad(WARLORDS_FOUNDRY_ENV.airshipPort);
    shipDim = 22;
  }
  if (ship) {
    fitRoot(ship, shipDim);
    ship.position.set(0, 0, 0);
    ship.rotation.y = Math.PI * 0.05;
    root.add(ship);
  } else {
    console.warn(
      "[WarlordsSkyEnv] No airship GLB found under /models/warlords/foundry/ — deploy airship.glb",
    );
  }

  // Soft deck plane for crew feet if mesh has no walkable surface
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.15, 4.5),
    new THREE.MeshStandardMaterial({
      color: 0x4a3420,
      roughness: 0.9,
      metalness: 0.05,
      transparent: true,
      opacity: 0.35,
    }),
  );
  deck.position.set(0, 0.05, 0.2);
  deck.receiveShadow = true;
  deck.name = "CrewDeckPad";
  root.add(deck);

  return {
    root,
    deckOrigin: new THREE.Vector3(0, 0.12, 0.2),
    lookAt: new THREE.Vector3(0, 1.2, 0),
  };
}
