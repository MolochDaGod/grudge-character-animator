// Shared helpers for the worge animal forms in /world: a single GLB cache and the
// "fit" transform (scale to ~2.2u tall, feet on the ground). COPIED from the lab
// (artifacts/character-viewer/src/utils/formFit.ts). The ONE divergence from the
// lab: instead of the lab's 3/4 showcase rotation, the world bakes a per-form
// forward correction so the animal's nose points along the character's facing.
// The form mounts under `facingRef`, which carries the humanoid's
// MODEL_FORWARD_OFFSET (-PI/2); fitFormRoot adds +PI/2 to cancel it, then corrects
// for the GLB's own native nose axis (`forwardDeg`). The morph-cloud point sampling
// (samplePointsFromObject/humanoidPoints) is intentionally NOT ported.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

export interface LoadedForm {
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
}

// Each animal form is a 14-32MB GLB; cache the parsed result so re-transforming
// into a form you've already used is instant.
const formCache = new Map<string, LoadedForm>();
const gltfLoader = new GLTFLoader();

export const IGUANA_FPS = 24;
export const IGUANA_CLIP_FRAMES: Record<string, readonly [number, number]> = {
  walk: [2, 28],
  run: [35, 55],
  idle: [61, 119],
  idle_battle: [130, 159],
  jump: [170, 205],
  attack1: [210, 230],
  attack2: [230, 250],
  power_attack: [250, 275],
  defence_start: [285, 294],
  defence_end: [295, 310],
  cast1: [320, 350],
  cast2: [350, 383],
  hit1: [390, 405],
  hit2: [405, 415],
  die1: [415, 443],
  die2: [448, 473],
};

export function sliceIguanaClips(clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  const master =
    clips.find((c) => /armaaction|murloc/i.test(c.name)) ?? clips[0];
  if (!master) return clips;
  const out: THREE.AnimationClip[] = [];
  for (const [name, [start, end]] of Object.entries(IGUANA_CLIP_FRAMES)) {
    out.push(THREE.AnimationUtils.subclip(master, name, start, end, IGUANA_FPS));
  }
  return out.length ? out : clips;
}

export async function loadForm(url: string): Promise<LoadedForm> {
  const cached = formCache.get(url);
  if (cached) return cached;
  const gltf = await gltfLoader.loadAsync(url);
  let clips = gltf.animations;
  if (/\/forms\/iguana\//i.test(url)) clips = sliceIguanaClips(clips);
  const entry: LoadedForm = {
    scene: gltf.scene as THREE.Group,
    clips,
  };
  formCache.set(url, entry);
  return entry;
}

/** Bounding box over SkinnedMesh body parts only (viewer convention). */
export function skinnedBounds(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  let any = false;
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      const m = o as THREE.SkinnedMesh;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox;
      if (b) {
        box.union(b.clone().applyMatrix4(m.matrixWorld));
        any = true;
      }
    }
  });
  if (!any) box.setFromObject(root);
  return box;
}

/**
 * Clone a form scene and apply the standard fit: scale to a ~2.2u box, feet on
 * y=0, centred on x/z, and rotate so the animal's nose points along the host
 * `facingRef` forward (toward travel / the enemy). `forwardDeg` is the GLB's
 * native nose yaw (+Z = 0, +X = 90); see FormConfig.forwardDeg.
 * Returns the transformed clone (world matrices are NOT yet updated).
 */
export function fitFormRoot(scene: THREE.Group, forwardDeg = 0): THREE.Group {
  const root = cloneSkinned(scene) as THREE.Group;
  const box = skinnedBounds(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 2.2 / maxDim;
  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  // +PI/2 cancels the humanoid MODEL_FORWARD_OFFSET (-PI/2) the form inherits from
  // facingRef; subtract the GLB's native nose axis so the muzzle ends up along
  // facing. +Z rigs (forwardDeg 0) -> PI/2; the ibex (forwardDeg -180) -> -PI/2.
  root.rotation.y = Math.PI / 2 - THREE.MathUtils.degToRad(forwardDeg);
  return root;
}
