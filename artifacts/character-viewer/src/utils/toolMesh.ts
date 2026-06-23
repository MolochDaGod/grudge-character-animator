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
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

/** Tag set on every fitted tool clone so the Scene can find / dispose its own. */
export const TOOL_TAG = "__grudgeToolClone";

/** Source formats the tool pipeline can ingest (uploads + pack assets). */
export type ToolAssetFormat = "glb" | "gltf" | "fbx";

/** Map a file name to a supported tool format (null if unsupported). */
export function toolFormatFromName(name: string): ToolAssetFormat | null {
  const n = name.toLowerCase();
  if (n.endsWith(".glb")) return "glb";
  if (n.endsWith(".gltf")) return "gltf";
  if (n.endsWith(".fbx")) return "fbx";
  return null;
}

/** Default world length (scene units) a one-handed hand prop should read at. */
const DEFAULT_TOOL_WORLD_LENGTH = 1.3;

/** Toon/flat wood tone used when a tool GLB ships without an embedded texture. */
const WOOD_COLOR = 0x8a5a2b;

const gltfLoader = new GLTFLoader();
const fbxLoader = new FBXLoader();
const sourceCache = new Map<string, Promise<THREE.Group>>();

/**
 * Load (and cache) a tool GLB's source scene. Callers must clone the result
 * before mutating — the cached scene is shared.
 */
export function loadToolSource(url: string): Promise<THREE.Group> {
  return loadToolSourceAny(url, "glb");
}

/**
 * Load (and cache) a tool source in any supported format (glb/gltf/fbx).
 * FBX rigs ship in centimetres and PBR-less materials — the downstream
 * `fitToolForHand` normalises by longest axis so the wildly different intrinsic
 * units never matter, and `applyToolStandardMaterial` re-skins everything to the
 * viewer's flat profile. Callers must clone the result before mutating — the
 * cached scene is shared per (format,url).
 */
export function loadToolSourceAny(
  url: string,
  format: ToolAssetFormat,
): Promise<THREE.Group> {
  const load = (): Promise<THREE.Group> =>
    format === "fbx"
      ? fbxLoader.loadAsync(url).then((g) => g as unknown as THREE.Group)
      : gltfLoader.loadAsync(url).then((gltf) => gltf.scene as THREE.Group);

  // Uploaded sources arrive as one-shot `blob:` object URLs that change on every
  // re-upload — caching them would retain a scene graph per upload for the life of
  // the tab (a slow leak). Only cache stable pack-asset URLs.
  if (url.startsWith("blob:")) return load();

  const key = `${format}:${url}`;
  let p = sourceCache.get(key);
  if (!p) {
    p = load();
    sourceCache.set(key, p);
  }
  return p;
}

/**
 * "Convert to our standards" → a standalone binary GLB Blob: re-materials the
 * source to the viewer's flat profile and serialises it as .glb so the result
 * can be downloaded and dropped straight into the asset pack. Input is cloned so
 * the shared cache is never mutated.
 */
export function exportToolGlb(source: THREE.Object3D): Promise<Blob> {
  const clone = source.clone(true);
  applyToolStandardMaterial(clone);

  // Normalise the exported mesh to the standard hand-prop world length so the
  // downloaded GLB drops into the pack already correctly sized (the standalone
  // file has no bone to fit against — runtime `fitToolForHand` still re-fits when
  // attached, but a sane intrinsic scale keeps the asset usable everywhere).
  const box = new THREE.Box3().setFromObject(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  const intrinsic = Math.max(size.x, size.y, size.z) || 1;
  clone.scale.setScalar(DEFAULT_TOOL_WORLD_LENGTH / intrinsic);

  const exporter = new GLTFExporter();
  return new Promise<Blob>((resolve, reject) => {
    exporter.parse(
      clone,
      (result) => {
        const blob = new Blob([result as ArrayBuffer], {
          type: "model/gltf-binary",
        });
        resolve(blob);
      },
      (err) => reject(err),
      { binary: true },
    );
  });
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
