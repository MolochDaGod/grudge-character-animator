/**
 * Load grudge6 race kits for Foundry airship cinema (SI 1.8 m).
 * Uses character-viewer RACES model/texture paths + FBXLoader.
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RACES } from "../../types/races";
import { assetUrl } from "../../config/assets";

const fbxLoader = new FBXLoader();
const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();

export interface FoundryCrewHero {
  id: string;
  name: string;
  raceId?: string;
  classId?: string;
  level?: number;
  avatarUrl?: string | null;
}

export interface LoadedCrew {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  heightM: number;
}

/** Map fleet race ids → viewer race folder ids */
export function mapRaceToViewerId(raceId?: string): string {
  const r = (raceId || "human").toLowerCase().replace(/[^a-z]/g, "");
  if (r.includes("barb") || r === "brb") return "barbarians";
  if (r.includes("dwarf") || r === "dwf") return "dwarves";
  if (r.includes("elf") || r === "elf") return "high-elves";
  if (r.includes("orc")) return "orcs";
  if (r.includes("undead") || r === "ud") return "undead";
  if (r.includes("human") || r === "wk" || r.includes("western")) return "western-kingdoms";
  // Try match RACES ids
  const hit = RACES.find((x) => x.id.includes(r) || r.includes(x.abbr.toLowerCase()));
  return hit?.id ?? "western-kingdoms";
}

function fitToHeight(root: THREE.Object3D, targetM: number): number {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const h = Math.max(size.y, 0.01);
  const s = targetM / h;
  root.scale.multiplyScalar(s);
  root.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(root);
  root.position.y -= box2.min.y;
  return targetM;
}

function applyTexture(root: THREE.Object3D, texUrl: string): void {
  const tex = texLoader.load(assetUrl(texUrl));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const sm = mat as THREE.MeshStandardMaterial;
      if (sm.map !== undefined) {
        sm.map = tex;
        sm.needsUpdate = true;
      }
    }
  });
}

function prepareShadows(root: THREE.Object3D): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

/**
 * Load crew mesh for airship. Prefer race FBX; fallback capsule only if load fails (then removed when ok).
 */
export async function loadFoundryCrewHero(hero: FoundryCrewHero): Promise<LoadedCrew> {
  const raceId = mapRaceToViewerId(hero.raceId);
  const race = RACES.find((r) => r.id === raceId) ?? RACES.find((r) => r.id === "western-kingdoms") ?? RACES[0]!;
  const url = assetUrl(race.modelUrl);
  const targetH = 1.8;

  try {
    let root: THREE.Group;
    let clips: THREE.AnimationClip[] = [];

    if (/\.glb|\.gltf/i.test(url)) {
      const gltf = await gltfLoader.loadAsync(url);
      root = gltf.scene as THREE.Group;
      clips = gltf.animations ?? [];
    } else {
      const fbx = await fbxLoader.loadAsync(url);
      root = fbx as THREE.Group;
      clips = fbx.animations ?? [];
    }

    prepareShadows(root);
    if (race.textureUrl) applyTexture(root, race.textureUrl);
    const heightM = fitToHeight(root, targetH);

    // Hide extra modular pieces that look like T-pose pile (show first body-ish)
    // Keep all for customizable kits — many need equipment toggle; show all for cinema presence

    const mixer = clips.length ? new THREE.AnimationMixer(root) : null;
    let idleAction: THREE.AnimationAction | null = null;
    let walkAction: THREE.AnimationAction | null = null;
    if (mixer) {
      const idleClip =
        clips.find((c) => /idle/i.test(c.name)) ||
        clips.find((c) => /stand|breath/i.test(c.name)) ||
        clips[0];
      const walkClip =
        clips.find((c) => /walk|run|locomotion/i.test(c.name)) || idleClip;
      if (idleClip) {
        idleAction = mixer.clipAction(idleClip);
        idleAction.play();
      }
      if (walkClip && walkClip !== idleClip) {
        walkAction = mixer.clipAction(walkClip);
        walkAction.setEffectiveWeight(0);
        walkAction.play();
      }
    }

    const g = new THREE.Group();
    g.name = `crew_${hero.id}`;
    g.add(root);
    g.userData.heroId = hero.id;
    g.userData.raceId = raceId;

    return { root: g, mixer, idleAction, walkAction, heightM };
  } catch (e) {
    console.error("[foundryCrew] load failed", hero.name, url, e);
    // Temporary colored capsule — labeled so we know it's a fail state
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.28, 1.1, 4, 8),
      new THREE.MeshStandardMaterial({ color: race.color || 0x888888 }),
    );
    body.position.y = 0.85;
    body.castShadow = true;
    g.add(body);
    return { root: g, mixer: null, idleAction: null, walkAction: null, heightM: 1.8 };
  }
}

export function setCrewAnim(
  crew: LoadedCrew,
  mode: "idle" | "walk",
): void {
  if (!crew.mixer) return;
  if (mode === "walk" && crew.walkAction) {
    crew.walkAction.setEffectiveWeight(1);
    if (crew.idleAction) crew.idleAction.setEffectiveWeight(0.15);
  } else {
    if (crew.idleAction) crew.idleAction.setEffectiveWeight(1);
    if (crew.walkAction) crew.walkAction.setEffectiveWeight(0);
  }
}
