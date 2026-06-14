// Shared helpers for the worge animal forms in /world: a single GLB cache and the
// "fit" transform (scale to ~2.2u tall, feet on the ground). COPIED from the lab
// (artifacts/character-viewer/src/utils/formFit.ts). The ONE divergence from the
// lab: the world does NOT bake the lab's 3/4 view rotation — facing is driven by
// the character's `facingRef` group (the form mounts as its child), so the fitted
// root rests at rotation.y = 0 like the humanoid mesh and the existing facing math
// applies. The morph-cloud point sampling (samplePointsFromObject/humanoidPoints)
// is intentionally NOT ported — /world swaps bodies directly, no dissolve.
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

export async function loadForm(url: string): Promise<LoadedForm> {
  const cached = formCache.get(url);
  if (cached) return cached;
  const gltf = await gltfLoader.loadAsync(url);
  const entry: LoadedForm = {
    scene: gltf.scene as THREE.Group,
    clips: gltf.animations,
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
 * y=0, centred on x/z. Unlike the lab this leaves rotation.y = 0 so the host
 * `facingRef` group can drive facing exactly as it does for the humanoid mesh.
 * Returns the transformed clone (world matrices are NOT yet updated).
 */
export function fitFormRoot(scene: THREE.Group): THREE.Group {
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
  return root;
}
