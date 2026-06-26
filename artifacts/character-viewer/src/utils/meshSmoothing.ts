import * as THREE from "three";

/**
 * Smooth shading for low-poly skinned characters.
 *
 * Toon_RTS body meshes are exported with *split* vertices along every hard edge:
 * two (or more) vertices share the exact same position but carry different
 * normals, so the GPU shades each triangle flat. That is what produces the
 * blocky, "cut-off" look at the wrist / ankle / elbow bends.
 *
 * This pass welds the *shading* (not the topology) by averaging the normals of
 * every vertex that shares a position, then writing the averaged normal back to
 * each of those vertices. Crucially it leaves `position`, `uv`, `skinIndex` and
 * `skinWeight` completely untouched — so skinning, UVs and the bind pose are
 * preserved exactly. Only the `normal` attribute changes.
 *
 * Safe to run on a `SkinnedMesh`; it never moves a vertex or alters bone
 * weights, so animation and the ragdoll system are unaffected.
 */
export function smoothNormalsAcrossSeams(geometry: THREE.BufferGeometry): void {
  const posAttr = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  if (!posAttr) return;

  // Ensure we have a normal attribute to start from.
  if (!geometry.getAttribute("normal")) {
    geometry.computeVertexNormals();
  }
  const normAttr = geometry.getAttribute("normal") as THREE.BufferAttribute;

  const count = posAttr.count;
  if (count === 0) return;

  // Position-based tolerance: scale the quantization to the model's own size so
  // it works whether the FBX is authored in ~1-unit or ~100-unit space.
  geometry.computeBoundingSphere();
  const radius = geometry.boundingSphere?.radius ?? 1;
  const tol = Math.max(radius * 1e-4, 1e-6);
  const inv = 1 / tol;

  // Bucket vertices by quantized position.
  const buckets = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const x = Math.round(posAttr.getX(i) * inv);
    const y = Math.round(posAttr.getY(i) * inv);
    const z = Math.round(posAttr.getZ(i) * inv);
    const key = `${x}|${y}|${z}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(i);
    else buckets.set(key, [i]);
  }

  // Average + write back per bucket.
  const acc = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (const indices of buckets.values()) {
    if (indices.length < 2) continue; // nothing to weld

    acc.set(0, 0, 0);
    for (const idx of indices) {
      n.set(normAttr.getX(idx), normAttr.getY(idx), normAttr.getZ(idx));
      acc.add(n);
    }
    if (acc.lengthSq() === 0) continue; // opposing normals cancelled — leave as-is
    acc.normalize();

    for (const idx of indices) {
      normAttr.setXYZ(idx, acc.x, acc.y, acc.z);
    }
  }

  normAttr.needsUpdate = true;
}

/**
 * Apply {@link smoothNormalsAcrossSeams} to every SkinnedMesh under `root`
 * (the deforming body parts). Static gear (weapons / shields) is skipped — it
 * keeps its authored hard edges, which look correct on metal props.
 *
 * Each geometry is processed once; a flag on `userData` guards against repeats
 * when meshes are re-traversed on preset / visibility changes.
 */
export function smoothCharacterBodyNormals(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.SkinnedMesh)) return;
    const geom = node.geometry;
    if (geom.userData.normalsSmoothed) return;
    smoothNormalsAcrossSeams(geom);
    geom.userData.normalsSmoothed = true;
  });
}
