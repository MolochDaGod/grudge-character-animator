/**
 * Warlords Foundry environment — camera + SI scale only.
 *
 * GLBs (staged under public/models/warlords/foundry/):
 *   airship.glb, floating_islands.glb (airship_port optional / R2)
 * Plate: /backgrounds/scene_airship.png
 *
 * Scale rule: airship longest horizontal span ≈ 18 m so 1.8 m crew read correctly.
 * Camera: establish + intro derived from ship world AABB after fit.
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

/** Ship length (max XZ) in metres after fit — human 1.8 m yardstick */
const SHIP_TARGET_LENGTH_M = 18;
/** Islands cluster max dim — large backdrop, not crushing the ship */
const ISLANDS_TARGET_MAX_M = 55;
/** Islands sit behind ship along −Z */
const ISLANDS_Z = -28;
const ISLANDS_Y = -4;

function prep(root: THREE.Object3D): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

/**
 * Uniform scale so max(size.x, size.z) === targetLengthM (or max dim if forceMax).
 * Centers XZ on origin; grounds min Y to groundY.
 */
function fitAndGround(
  root: THREE.Object3D,
  targetM: number,
  opts?: { useMaxDim?: boolean; groundY?: number },
): THREE.Box3 {
  const useMaxDim = opts?.useMaxDim ?? false;
  const groundY = opts?.groundY ?? 0;

  root.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const basis = useMaxDim
    ? Math.max(size.x, size.y, size.z, 0.001)
    : Math.max(size.x, size.z, 0.001);
  const s = targetM / basis;
  root.scale.multiplyScalar(s);

  root.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= box.min.y - groundY;

  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root);
}

async function tryLoad(path: string): Promise<THREE.Group | null> {
  const candidates = [path, assetUrl(path), `https://assets.grudge-studio.com${path}`];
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

export interface CamShot {
  pos: THREE.Vector3;
  look: THREE.Vector3;
}

export interface WarlordsSkyEnv {
  root: THREE.Group;
  deckOrigin: THREE.Vector3;
  lookAt: THREE.Vector3;
  /** Settled deck framing */
  establish: CamShot;
  /** Sky approach start */
  intro: CamShot;
  shipBox: THREE.Box3;
}

/** Cinema FOV used by WarlordsAirshipCinema — keep framing in sync */
const CINEMA_VFOV_DEG = 38;

function cameraFromShipBox(box: THREE.Box3): {
  deckOrigin: THREE.Vector3;
  lookAt: THREE.Vector3;
  establish: CamShot;
  intro: CamShot;
} {
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  // Deck: lower hull band (gondola / walkway), not mid-balloon
  const deckY =
    box.min.y + Math.min(Math.max(size.y * 0.18, 0.9), Math.max(2.4, size.y * 0.32));
  const deckOrigin = new THREE.Vector3(center.x, deckY, center.z);
  const lookAt = new THREE.Vector3(center.x, deckY + 1.15, center.z);

  // FOV-aware distance so ~18 m hull + mast fills frame with margin
  const span = Math.max(size.x, size.z, 1);
  const halfFit = Math.max(size.y * 0.55, span * 0.38, 4);
  const vFov = (CINEMA_VFOV_DEG * Math.PI) / 180;
  const distFov = halfFit / Math.tan(vFov * 0.5);
  const dist = Math.max(16, distFov * 1.12, span * 0.95);

  const establish: CamShot = {
    pos: new THREE.Vector3(
      center.x + dist * 0.1,
      deckY + dist * 0.32,
      center.z + dist * 0.88,
    ),
    look: lookAt.clone(),
  };

  const intro: CamShot = {
    pos: new THREE.Vector3(
      center.x + dist * 0.28,
      deckY + dist * 0.95,
      center.z + dist * 1.45,
    ),
    look: new THREE.Vector3(center.x, center.y + size.y * 0.12, center.z - span * 0.12),
  };

  return { deckOrigin, lookAt, establish, intro };
}

/**
 * Load flying airship + floating islands; return SI-scaled env + camera shots.
 */
export async function loadWarlordsSkyEnv(): Promise<WarlordsSkyEnv> {
  const root = new THREE.Group();
  root.name = "WarlordsSkyEnv";

  // ── Floating islands (backdrop) ─────────────────────────────────────
  const islands = await tryLoad(WARLORDS_FOUNDRY_ENV.floatingIslands);
  if (islands) {
    fitAndGround(islands, ISLANDS_TARGET_MAX_M, { useMaxDim: true, groundY: ISLANDS_Y });
    islands.position.x += 0;
    islands.position.z += ISLANDS_Z;
    islands.rotation.y = 0.4;
    // Re-ground after offset
    islands.updateMatrixWorld(true);
    const ib = new THREE.Box3().setFromObject(islands);
    islands.position.y += ISLANDS_Y - ib.min.y;
    root.add(islands);
  }

  // ── Airship (primary subject) ───────────────────────────────────────
  let ship = await tryLoad(WARLORDS_FOUNDRY_ENV.airship);
  if (!ship) ship = await tryLoad(WARLORDS_FOUNDRY_ENV.airshipPort);

  let shipBox = new THREE.Box3(
    new THREE.Vector3(-6, 0, -2),
    new THREE.Vector3(6, 4, 2),
  );

  if (ship) {
    shipBox = fitAndGround(ship, SHIP_TARGET_LENGTH_M, { groundY: 0 });
    ship.rotation.y = Math.PI * 0.04;
    ship.updateMatrixWorld(true);
    shipBox = new THREE.Box3().setFromObject(ship);
    root.add(ship);
  } else {
    console.warn(
      "[WarlordsSkyEnv] No airship GLB under /models/warlords/foundry/airship.glb",
    );
  }

  const cams = cameraFromShipBox(shipBox);

  // Thin deck pad aligned to measured deck (crew feet) — low opacity
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(
      Math.min(14, shipBox.getSize(new THREE.Vector3()).x * 0.55),
      0.08,
      Math.min(5, Math.max(3.5, shipBox.getSize(new THREE.Vector3()).z * 0.45)),
    ),
    new THREE.MeshStandardMaterial({
      color: 0x4a3420,
      roughness: 0.92,
      metalness: 0.05,
      transparent: true,
      opacity: 0.2,
    }),
  );
  deck.position.copy(cams.deckOrigin);
  deck.position.y = cams.deckOrigin.y - 0.02;
  deck.receiveShadow = true;
  deck.name = "CrewDeckPad";
  root.add(deck);

  return {
    root,
    deckOrigin: cams.deckOrigin,
    lookAt: cams.lookAt,
    establish: cams.establish,
    intro: cams.intro,
    shipBox,
  };
}
