// ── Harvest-tool mesh pipeline ("convert to our standards") ───────────────────
//
// The fishing rod is the first harvest tool with a real mesh. Unlike weapons
// (static meshes embedded in each character FBX, already in the model's coordinate
// space) a tool ships as a standalone glTF/GLB with arbitrary intrinsic units and
// PBR materials. This module is the reusable seam that brings ANY external tool
// GLB onto the project's standards before it is attached to a hand bone:
//
//   • load + cache the GLB (one network fetch per url),
//   • fit it to a sensible hand-prop world length (NOT the 2.2u full-body fit),
//   • re-material to the toon/flat MeshPhongMaterial profile the viewer uses,
//   • keep an embedded texture when present, else fall back to a wood tone.
//
// The fitted clone is returned ready to `.add()` onto a bone; it inherits the
// bone's world transform, and the fit math cancels out the bone's world scale so
// the tool reads at a real-world size regardless of the character's auto-fit.

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/** Tag set on every fitted tool clone so the Scene can find / dispose its own. */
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
 * Re-material a tool subtree to the viewer's toon/flat MeshPhongMaterial profile
 * (no gloss/specular), preserving an embedded base-color map when present and
 * otherwise tinting a neutral wood tone. Each mesh gets its OWN material so later
 * per-mesh edits never bleed across instances.
 */
export function applyToolStandardMaterial(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!(mesh as THREE.Mesh).isMesh) return;
    const src = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const map =
      src && "map" in src ? (src as THREE.MeshStandardMaterial).map ?? null : null;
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
 * Produce a standards-fitted clone of a loaded tool source, scaled so its longest
 * axis reads at `targetWorldLength` scene units once parented to `handBone` (the
 * bone's world scale is cancelled out). The clone is tagged with TOOL_TAG.
 */
export function fitToolForHand(
  source: THREE.Group,
  handBone: THREE.Object3D,
  targetWorldLength = DEFAULT_TOOL_WORLD_LENGTH,
): THREE.Group {
  const clone = source.clone(true);
  applyToolStandardMaterial(clone);

  // Intrinsic longest axis (in the GLB's own units).
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const intrinsic = Math.max(size.x, size.y, size.z) || 1;

  // Cancel the bone's world scale so the prop reads at a real-world size no matter
  // how the character was auto-fit.
  handBone.updateWorldMatrix(true, false);
  const bonePos = new THREE.Vector3();
  const boneQuat = new THREE.Quaternion();
  const boneScale = new THREE.Vector3();
  handBone.matrixWorld.decompose(bonePos, boneQuat, boneScale);
  const boneWorldScale =
    (Math.abs(boneScale.x) + Math.abs(boneScale.y) + Math.abs(boneScale.z)) / 3 ||
    1;

  clone.scale.setScalar(targetWorldLength / (intrinsic * boneWorldScale));
  clone.userData[TOOL_TAG] = true;
  return clone;
}

/** Dispose a tool clone's per-clone MeshPhongMaterials (geometry is shared). */
export function disposeToolClone(clone: THREE.Object3D): void {
  clone.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!(mesh as THREE.Mesh).isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) m?.dispose();
  });
}
