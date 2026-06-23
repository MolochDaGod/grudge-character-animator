import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { readFileSync } from "node:fs";

(THREE.TextureLoader.prototype as unknown as { load: () => THREE.Texture }).load = () =>
  new THREE.Texture();
(THREE.ImageLoader.prototype as unknown as { load: () => object }).load = () => ({});

const path = process.argv[2];
if (!path) throw new Error("usage: inspect-weapon-pack <fbx path>");
const buf = readFileSync(path);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
const root = new FBXLoader().parse(ab, "") as unknown as THREE.Group;
root.updateWorldMatrix(true, true);

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const meshes: string[] = [];
const bones: string[] = [];
let skinned = 0;
root.traverse((o) => {
  const m = o as THREE.Mesh;
  if (m.isMesh && m.geometry) {
    const sk = o as unknown as THREE.SkinnedMesh;
    const isSkinned = !!sk.isSkinnedMesh;
    if (isSkinned) skinned++;
    _box.setFromObject(m);
    _box.getSize(_size);
    const matName = Array.isArray(m.material)
      ? m.material.map((mm) => mm.name).join("|")
      : (m.material as THREE.Material)?.name;
    meshes.push(
      `${isSkinned ? "[SKINNED] " : "[static]  "}${o.name}  ` +
        `size=(${_size.x.toFixed(2)},${_size.y.toFixed(2)},${_size.z.toFixed(2)})  mat=${matName}`,
    );
  }
  if ((o as THREE.Bone).isBone) bones.push(o.name);
});

console.log(`\n=== MESHES (${meshes.length}, skinned=${skinned}) ===`);
for (const m of meshes) console.log(m);
console.log(`\n=== BONES (${bones.length}) ===`);
console.log(bones.join(", "));
