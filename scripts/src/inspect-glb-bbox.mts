import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const path = resolve(process.argv[2] ?? "");
if (!path) {
  console.error("usage: tsx inspect-glb-bbox.mts <path.glb>");
  process.exit(1);
}

const gltf = await new GLTFLoader().loadAsync(pathToFileURL(path).href);
const box = new THREE.Box3().setFromObject(gltf.scene);
const size = box.getSize(new THREE.Vector3());
const center = box.getCenter(new THREE.Vector3());
let meshes = 0;
const texSet = new Set<string>();
gltf.scene.traverse((o) => {
  const m = o as THREE.Mesh;
  if (!m.isMesh) return;
  meshes++;
  const mats = Array.isArray(m.material) ? m.material : [m.material];
  for (const mat of mats) {
    if (!mat || !(mat instanceof THREE.MeshStandardMaterial)) continue;
    for (const key of [
      "map",
      "normalMap",
      "roughnessMap",
      "metalnessMap",
      "aoMap",
      "emissiveMap",
    ] as const) {
      const t = mat[key];
      if (t) texSet.add(t.uuid);
    }
  }
});
console.log(
  JSON.stringify(
    {
      path,
      size: { x: size.x, y: size.y, z: size.z },
      center: { x: center.x, y: center.y, z: center.z },
      min: { x: box.min.x, y: box.min.y, z: box.min.z },
      max: { x: box.max.x, y: box.max.y, z: box.max.z },
      meshes,
      uniqueTextures: texSet.size,
    },
    null,
    2,
  ),
);