/**
 * Practice fauna for Warlords hub playground — 2 boars for dodge/charge/skinning.
 * Scene (2) has no boars; spawn simple SI capsules until a CDN creature GLB is wired.
 */
import * as THREE from "three";
import { createGltfLoader } from "../../../lib/gltfLoader";

/** Approved CDN candidates — first HEAD/load win; else procedural stand-in */
export const BOAR_CDN_CANDIDATES = [
  "https://assets.grudge-studio.com/models/creatures/boar.glb",
  "https://assets.grudge-studio.com/asset-packs/animals/boar.glb",
  "/assets/forms/boar.glb",
];

export interface PlaygroundBoar {
  id: string;
  root: THREE.Group;
  /** Charge target world XZ */
  home: THREE.Vector3;
  phase: "idle" | "charge" | "recover";
  t: number;
  hp: number;
}

function proceduralBoar(id: string, color: number): THREE.Group {
  const g = new THREE.Group();
  g.name = id;
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.35, 0.7, 4, 8),
    new THREE.MeshStandardMaterial({ color, roughness: 0.85 }),
  );
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.45;
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.9 }),
  );
  head.position.set(0.55, 0.5, 0);
  g.add(head);
  g.userData.playgroundBoar = true;
  g.userData.procedural = true;
  return g;
}

export async function spawnPlaygroundBoars(
  parent: THREE.Object3D,
  islandFeet: THREE.Vector3[],
): Promise<PlaygroundBoar[]> {
  const spots =
    islandFeet.length >= 2
      ? islandFeet.slice(0, 2)
      : [
          new THREE.Vector3(8, 0, 14),
          new THREE.Vector3(-10, 0, 18),
        ];

  let meshTemplate: THREE.Object3D | null = null;
  const loader = await createGltfLoader();
  for (const url of BOAR_CDN_CANDIDATES) {
    try {
      const gltf = await loader.loadAsync(url);
      meshTemplate = gltf.scene;
      console.info("[playgroundFauna] boar mesh", url);
      break;
    } catch {
      /* try next */
    }
  }
  if (!meshTemplate) {
    console.warn(
      "[playgroundFauna] no CDN boar GLB — using procedural practice hogs",
    );
  }

  const out: PlaygroundBoar[] = [];
  const colors = [0x6b4423, 0x5a3a28];
  for (let i = 0; i < 2; i++) {
    const home = spots[i]!.clone();
    const root = meshTemplate
      ? (meshTemplate.clone(true) as THREE.Group)
      : proceduralBoar(`boar_${i}`, colors[i]!);
    root.name = `playground_boar_${i}`;
    root.position.copy(home);
    // SI: ~0.9 m shoulder if mesh loaded raw
    if (meshTemplate) {
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const h = box.getSize(new THREE.Vector3()).y || 1;
      const s = 0.95 / Math.max(h, 0.01);
      root.scale.multiplyScalar(s);
      root.position.y = home.y;
    }
    parent.add(root);
    out.push({
      id: `boar_${i}`,
      root,
      home,
      phase: "idle",
      t: i * 1.7,
      hp: 40,
    });
  }
  return out;
}

/** Simple charge loop toward a threat point (player/camera). */
export function updatePlaygroundBoar(
  b: PlaygroundBoar,
  dt: number,
  threat: THREE.Vector3 | null,
): void {
  b.t += dt;
  const pos = b.root.position;
  if (b.phase === "idle") {
    if (threat && pos.distanceTo(threat) < 14 && b.t > 2.5) {
      b.phase = "charge";
      b.t = 0;
    } else {
      pos.x = b.home.x + Math.sin(b.t * 0.4) * 0.6;
      pos.z = b.home.z + Math.cos(b.t * 0.35) * 0.6;
    }
    return;
  }
  if (b.phase === "charge" && threat) {
    const dir = threat.clone().sub(pos);
    dir.y = 0;
    const len = dir.length() || 1;
    dir.multiplyScalar(1 / len);
    pos.addScaledVector(dir, 5.5 * dt);
    b.root.rotation.y = Math.atan2(dir.x, dir.z);
    if (b.t > 1.4 || len < 1.2) {
      b.phase = "recover";
      b.t = 0;
    }
    return;
  }
  // recover → home
  const homeDir = b.home.clone().sub(pos);
  homeDir.y = 0;
  if (homeDir.length() < 0.4 || b.t > 3) {
    b.phase = "idle";
    b.t = 0;
    return;
  }
  homeDir.normalize();
  pos.addScaledVector(homeDir, 2.2 * dt);
  b.root.rotation.y = Math.atan2(homeDir.x, homeDir.z);
}
