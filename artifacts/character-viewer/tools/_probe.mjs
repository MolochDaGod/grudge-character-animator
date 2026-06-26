import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { readFileSync } from "node:fs";

// Headless node: stub texture loading (we only need skeletons + clips).
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
THREE.ImageLoader.prototype.load = function () { return {}; };

function load(path) {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const loader = new FBXLoader();
  return loader.parse(ab, "");
}

function bestSkeleton(group) {
  let best = null;
  group.traverse((c) => {
    if (c.isSkinnedMesh && c.skeleton) {
      if (!best || c.skeleton.bones.length > best.bones.length) best = c.skeleton;
    }
  });
  if (best) return best;
  const bones = [];
  group.traverse((c) => { if (c.isBone) bones.push(c); });
  return bones.length ? new THREE.Skeleton(bones) : null;
}

function q4(q) { return [q.x, q.y, q.z, q.w].map((v) => +v.toFixed(3)); }

const target = load("public/assets/barbarians/models/characters/BRB_Characters_customizable.FBX");
const source = load("public/anims/mixamo/locomotion/idle.fbx");

target.updateMatrixWorld(true);
source.updateMatrixWorld(true);

const tSkel = bestSkeleton(target);
const sSkel = bestSkeleton(source);

console.log("=== TARGET (BRB) ===");
console.log("bones:", tSkel.bones.length);
console.log("names:", tSkel.bones.map((b) => b.name).join(", "));
const tp = tSkel.bones.find((b) => /Pelvis/i.test(b.name));
if (tp) {
  console.log("Pelvis local q:", q4(tp.quaternion));
  console.log("Pelvis world q:", q4(tp.getWorldQuaternion(new THREE.Quaternion())));
}
const tThigh = tSkel.bones.find((b) => /L[_ ]?Thigh/i.test(b.name));
if (tThigh) console.log("L Thigh local q:", q4(tThigh.quaternion), "world:", q4(tThigh.getWorldQuaternion(new THREE.Quaternion())));

console.log("\n=== SOURCE (Mixamo idle) ===");
console.log("bones:", sSkel.bones.length);
console.log("names:", sSkel.bones.map((b) => b.name).join(", "));
console.log("clips:", source.animations.map((a) => `${a.name} (${a.duration.toFixed(2)}s, ${a.tracks.length} tracks)`).join(" | "));
const sh = sSkel.bones.find((b) => /Hips/i.test(b.name));
if (sh) {
  console.log("Hips local q:", q4(sh.quaternion));
  console.log("Hips world q:", q4(sh.getWorldQuaternion(new THREE.Quaternion())));
  console.log("Hips world pos:", q4(sh.getWorldPosition(new THREE.Vector3())).slice(0, 3), "y=", sh.getWorldPosition(new THREE.Vector3()).y.toFixed(3));
}
const sThigh = sSkel.bones.find((b) => /LeftUpLeg/i.test(b.name));
if (sThigh) console.log("LeftUpLeg world q:", q4(sThigh.getWorldQuaternion(new THREE.Quaternion())));

const sampleTrack = source.animations[0]?.tracks.slice(0, 3).map((t) => t.name);
console.log("sample track names:", sampleTrack);
