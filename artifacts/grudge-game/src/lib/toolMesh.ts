// Harvest-tool mesh pipeline (ported from character-viewer/src/utils/toolMesh.ts).
//
// Leaf artifacts can't import each other, so this three-only util is duplicated
// here for the /game/harvest tool-transform editor. It brings an external tool
// GLB onto the project's standards before it is attached to a hand bone:
//   • load + cache the GLB (one network fetch per url),
//   • fit it to a sensible hand-prop world length (NOT the full-body fit),
//   • re-material to the toon/flat MeshPhongMaterial profile,
//   • keep an embedded texture when present, else fall back to a wood tone.

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/** Tag set on every fitted tool clone so callers can find / dispose their own. */
export const TOOL_TAG = "__grudgeToolClone";

/** Default world length (scene units) a one-handed hand prop should read at. */
const DEFAULT_TOOL_WORLD_LENGTH = 1.3;

/** Toon/flat wood tone used when a tool GLB ships without an embedded texture. */
const WOOD_COLOR = 0x8a5a2b;

const gltfLoader = new GLTFLoader();
const sourceCache = new Map<string, Promise<THREE.Group>>();

/**
 * Load (and cache) a tool GLB's source scene. Callers must clone the result
 * before mutating — the cached scene is shared.
 */
export function loadToolSource(url: string): Promise<THREE.Group> {
  let p = sourceCache.get(url);
  if (!p) {
    p = gltfLoader.loadAsync(url).then((gltf) => gltf.scene as THREE.Group);
    sourceCache.set(url, p);
  }
  return p;
}

/**
 * Re-material a tool subtree to a toon/flat MeshPhongMaterial profile (no
 * gloss/specular), preserving an embedded base-color map when present and
 * otherwise tinting a neutral wood tone. Each mesh gets its OWN material.
 */
export function applyToolStandardMaterial(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!(mesh as THREE.Mesh).isMesh) return;
    const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const map =
      src && "map" in src ? ((src as THREE.MeshStandardMaterial).map ?? null) : null;
    mesh.material = new THREE.MeshPhongMaterial({
      map,
      color: map ? 0xffffff : WOOD_COLOR,
      shininess: 6,
      specular: 0x0a0a0a,
    });
    mesh.castShadow = false;
    mesh.receiveShadow = false;
  });
}

/**
 * Produce a standards-fitted clone of a loaded tool source, scaled so its
 * longest axis reads at `targetWorldLength` scene units once parented to
 * `handBone` (the bone's world scale is cancelled out). Tagged with TOOL_TAG.
 */
export function fitToolForHand(
  source: THREE.Group,
  handBone: THREE.Object3D,
  targetWorldLength = DEFAULT_TOOL_WORLD_LENGTH,
): THREE.Group {
  const clone = source.clone(true);
  applyToolStandardMaterial(clone);

  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const intrinsic = Math.max(size.x, size.y, size.z) || 1;

  handBone.updateWorldMatrix(true, false);
  const bonePos = new THREE.Vector3();
  const boneQuat = new THREE.Quaternion();
  const boneScale = new THREE.Vector3();
  handBone.matrixWorld.decompose(bonePos, boneQuat, boneScale);
  const boneWorldScale =
    (Math.abs(boneScale.x) + Math.abs(boneScale.y) + Math.abs(boneScale.z)) / 3 || 1;

  clone.scale.setScalar(targetWorldLength / (intrinsic * boneWorldScale));
  clone.userData[TOOL_TAG] = true;
  return clone;
}

/**
 * Build a placeholder hand-prop proxy for a tool that has no GLB yet, so its
 * grip transform can still be authored. A thin elongated handle (long axis = Y)
 * plus a contrasting head marker, fit to the same hand-prop world length.
 */
export function makePlaceholderTool(
  handBone: THREE.Object3D,
  targetWorldLength = DEFAULT_TOOL_WORLD_LENGTH,
): THREE.Group {
  const group = new THREE.Group();
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 1, 10),
    new THREE.MeshPhongMaterial({ color: WOOD_COLOR, shininess: 6, specular: 0x0a0a0a }),
  );
  handle.position.y = 0.5;
  group.add(handle);
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.12, 0.1),
    new THREE.MeshPhongMaterial({ color: 0x9aa0a6, shininess: 6, specular: 0x111111 }),
  );
  head.position.y = 1;
  group.add(head);

  handBone.updateWorldMatrix(true, false);
  const bonePos = new THREE.Vector3();
  const boneQuat = new THREE.Quaternion();
  const boneScale = new THREE.Vector3();
  handBone.matrixWorld.decompose(bonePos, boneQuat, boneScale);
  const boneWorldScale =
    (Math.abs(boneScale.x) + Math.abs(boneScale.y) + Math.abs(boneScale.z)) / 3 || 1;
  group.scale.setScalar(targetWorldLength / boneWorldScale);
  group.userData[TOOL_TAG] = true;
  return group;
}

/** Dispose a tool clone's per-clone materials + any owned geometry. */
export function disposeToolClone(clone: THREE.Object3D): void {
  clone.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!(mesh as THREE.Mesh).isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) m?.dispose();
  });
}
