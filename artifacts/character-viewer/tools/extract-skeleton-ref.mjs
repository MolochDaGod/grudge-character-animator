// ─────────────────────────────────────────────────────────────────────────────
// Bip001 skeleton ground-truth extractor
//
// Loads a Grudge-6 customizable character FBX and walks the CANONICAL Bip001
// bone chain (shallowest node per name via BFS — the same connected anatomical
// chain the bake/retarget uses; see bake-anims.mjs for why duplicates exist).
//
// Emits ONLY measured / structural facts read straight off the FBX bind pose —
// no authored labels. Humanoid role + rigid-body/head-neck classification are
// authored separately in src/types/skeleton.ts (the typed bone dictionary), and
// scripts/src/validate-skeleton.ts cross-checks that dictionary against this file.
//
// Per canonical bone:
//   - name        canonical Bip001 bone name (as FBXLoader emits it, underscores)
//   - parent      nearest canonical ancestor bone (null for the root)
//   - restLength  world-space distance to parent bind position (model units)
//   - bindPos     bind-pose world position [x,y,z]
//   - bindQuat    bind-pose world quaternion [x,y,z,w]
//   - axis        unit direction parent→bone in world space (bone's long axis)
//   - depth       bone depth from root (parents-before-children ordering)
//
// Output: public/assets/skeleton-reference.json
//
// Run from the artifact dir so `three` resolves:
//   node tools/extract-skeleton-ref.mjs
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { readFileSync, writeFileSync } from "node:fs";

THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
THREE.ImageLoader.prototype.load = function () { return {}; };

const TARGET_FBX = "public/assets/barbarians/models/characters/BRB_Characters_customizable.FBX";
const OUTPUT = "public/assets/skeleton-reference.json";

function loadFBX(path) {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new FBXLoader().parse(ab, "");
}

// Shallowest bone node per name (BFS) = one clean connected chain.
function canonicalBoneMap(group) {
  const map = new Map();
  const q = [...group.children];
  while (q.length) {
    const n = q.shift();
    if (n.isBone && !map.has(n.name)) map.set(n.name, n);
    q.push(...n.children);
  }
  return map;
}

// Nearest ancestor that is itself a canonical bone (the canonical parent).
function canonicalParent(bone, canon) {
  let cur = bone.parent;
  while (cur) {
    if (cur.isBone && canon.get(cur.name) === cur) return cur.name;
    cur = cur.parent;
  }
  return null;
}

function boneDepth(bone) {
  let d = 0, cur = bone.parent;
  while (cur) { if (cur.isBone) d++; cur = cur.parent; }
  return d;
}

const root = loadFBX(TARGET_FBX);
root.updateMatrixWorld(true);
const canon = canonicalBoneMap(root);

const round = (n) => Math.round(n * 1e5) / 1e5;
const v3 = (v) => [round(v.x), round(v.y), round(v.z)];
const q4 = (q) => [round(q.x), round(q.y), round(q.z), round(q.w)];

const bones = [];
for (const [name, bone] of canon) {
  const parent = canonicalParent(bone, canon);
  const pos = bone.getWorldPosition(new THREE.Vector3());
  const quat = bone.getWorldQuaternion(new THREE.Quaternion());
  let restLength = 0;
  let axis = [0, 1, 0];
  if (parent) {
    const pPos = canon.get(parent).getWorldPosition(new THREE.Vector3());
    const delta = pos.clone().sub(pPos);
    restLength = delta.length();
    if (restLength > 1e-6) axis = v3(delta.normalize());
  }
  bones.push({
    name,
    parent,
    restLength: round(restLength),
    bindPos: v3(pos),
    bindQuat: q4(quat),
    axis,
    depth: boneDepth(bone),
  });
}

bones.sort((a, b) => a.depth - b.depth || a.name.localeCompare(b.name));

const out = {
  generatedAt: new Date().toISOString(),
  sourceFbx: TARGET_FBX.replace("public/assets/", ""),
  note: "Canonical Bip001 bind-pose ground truth (measured from FBX). restLength/bindPos in model units (pre auto-fit). Humanoid roles + rigid/headNeck classification live in src/types/skeleton.ts.",
  boneCount: bones.length,
  bones,
};

writeFileSync(OUTPUT, JSON.stringify(out, null, 2) + "\n");
console.log(`[skeleton-ref] ${bones.length} canonical bones → ${OUTPUT}`);
for (const b of bones) {
  console.log(
    `  ${String(b.depth).padStart(2)} ${b.name.padEnd(20)} parent=${(b.parent ?? "—").padEnd(18)} len=${b.restLength.toFixed(3).padStart(8)}`,
  );
}
