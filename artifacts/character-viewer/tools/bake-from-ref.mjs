// ─────────────────────────────────────────────────────────────────────────────
// Offline Mixamo → Bip001 animation bake
//
// WHY OFFLINE: the previous runtime "delta" retarget assumed the source (Mixamo)
// and target (Bip001) shared a world frame. They do NOT — the Bip001 bind has
// every bone's world quaternion in a 120° basis (Pelvis world ≈ [.5,.5,.5,.5])
// while Mixamo bind is Y-up near-identity. A world-delta LEFT-multiply therefore
// rotated motion into the wrong axes (the "90° + collapse" bug).
//
// CORRECT TRANSFER (bind-relative, frame-independent):
//     tgtWorld(t) = tgtBindWorld · ( inv(srcBindWorld) · srcWorld(t) )
// i.e. express the source bone's motion in its OWN bind-local frame, then replay
// it in the target bone's bind-local frame. Identical skeletons → exact copy;
// differing bind frames → motion is re-based correctly.
//
// Output: rotation-only LOCAL quaternion tracks named for the Bip001 bones, so
// they conform to the live mesh (never stretch it) and are portable to the
// in-browser skeleton regardless of the group's facing rotation / auto-scale.
//
// Run from the artifact dir so `three` resolves:
//   node tools/bake-anims.mjs [filter ...]
// With no args it bakes every Mixamo clip under public/anims; args filter by
// path substring (e.g. `node tools/bake-anims.mjs locomotion`).
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

// Headless node: stub texture loading (we only need skeletons + clips).
// Some FBX embed binary textures that call window.URL.createObjectURL.
if (typeof globalThis.window === "undefined") {
  globalThis.window = {
    URL: {
      createObjectURL: () => "blob:bake-stub",
      revokeObjectURL: () => {},
    },
  };
}
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
THREE.ImageLoader.prototype.load = function () { return {}; };

const PUBLIC = "public";
// bake-from-ref: input/output dirs come from env so packs can be baked from anywhere.
const ANIMS_DIR = process.env.BAKE_SRC_DIR || join(PUBLIC, "anims");
const BAKED_DIR = process.env.BAKE_OUT_DIR || join(ANIMS_DIR, "baked");
const TARGET_FBX = "public/assets/barbarians/models/characters/BRB_Characters_customizable.FBX";

// Bip001 → Mixamo bone map. Keep in sync with src/types/boneMap.ts (DEFAULT_BONE_MAP).
const BONE_MAP = {
  Bip001_Pelvis:     "mixamorigHips",
  Bip001_Spine:      "mixamorigSpine",
  Bip001_Neck:       "mixamorigNeck",
  Bip001_Head:       "mixamorigHead",
  Bip001_L_Clavicle: "mixamorigLeftShoulder",
  Bip001_L_UpperArm: "mixamorigLeftArm",
  Bip001_L_Forearm:  "mixamorigLeftForeArm",
  Bip001_L_Hand:     "mixamorigLeftHand",
  Bip001_R_Clavicle: "mixamorigRightShoulder",
  Bip001_R_UpperArm: "mixamorigRightArm",
  Bip001_R_Forearm:  "mixamorigRightForeArm",
  Bip001_R_Hand:     "mixamorigRightHand",
  Bip001_L_Thigh:    "mixamorigLeftUpLeg",
  Bip001_L_Calf:     "mixamorigLeftLeg",
  Bip001_L_Foot:     "mixamorigLeftFoot",
  Bip001_L_Toe0:     "mixamorigLeftToeBase",
  Bip001_R_Thigh:    "mixamorigRightUpLeg",
  Bip001_R_Calf:     "mixamorigRightLeg",
  Bip001_R_Foot:     "mixamorigRightFoot",
  Bip001_R_Toe0:     "mixamorigRightToeBase",
};

// Bone long-axis child (target bone -> its mapped child) used to measure the
// bind-pose swing direction. Mixamo clip binds are T-pose (arms horizontal) while
// the Bip001 target bind is A-pose (~40° down); transferring a world-delta onto a
// differently-posed bind leaves a constant ~40° residual that swings the arms
// behind and pulls the hands together. qFix (built per pair below) rotates each
// target bone's bind DIRECTION onto the source bind DIRECTION, cancelling that
// residual while preserving the target bone's own roll.
const CHILD_FOR_DIR = {
  Bip001_Spine:      "Bip001_Neck",
  Bip001_Neck:       "Bip001_Head",
  Bip001_L_Clavicle: "Bip001_L_UpperArm",
  Bip001_L_UpperArm: "Bip001_L_Forearm",
  Bip001_L_Forearm:  "Bip001_L_Hand",
  Bip001_R_Clavicle: "Bip001_R_UpperArm",
  Bip001_R_UpperArm: "Bip001_R_Forearm",
  Bip001_R_Forearm:  "Bip001_R_Hand",
  Bip001_L_Thigh:    "Bip001_L_Calf",
  Bip001_L_Calf:     "Bip001_L_Foot",
  Bip001_R_Thigh:    "Bip001_R_Calf",
  Bip001_R_Calf:     "Bip001_R_Foot",
};

function loadFBX(path) {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new FBXLoader().parse(ab, "");
}

function boneNameVariants(fbxStyle) {
  const out = new Set([fbxStyle]);
  out.add(fbxStyle.replace(/_/g, " "));
  if (fbxStyle.startsWith("mixamorig") && !fbxStyle.includes(":")) {
    out.add(`mixamorig:${fbxStyle.slice("mixamorig".length)}`);
  }
  if (fbxStyle.startsWith("mixamorig:")) {
    out.add(fbxStyle.replace("mixamorig:", "mixamorig"));
  }
  return [...out];
}

function findMappedBone(bones, fbxStyleName) {
  for (const v of boneNameVariants(fbxStyleName)) {
    const b = bones.get(v);
    if (b) return b;
  }
  return null;
}

async function loadGLB(path) {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const gltf = await new GLTFLoader().parseAsync(ab, "");
  if (!gltf?.scene) throw new Error(`GLB parse failed: ${path}`);
  return gltf.scene.getObjectByName("TARGET_ARM") ?? gltf.scene;
}

const targetGlbArg = process.argv.find((a) => a.startsWith("--target-glb="));
const TARGET_GLB = targetGlbArg ? targetGlbArg.slice("--target-glb=".length) : null;

// CANONICAL skeleton: these FBX (esp. the Bip001 customizable meshes) contain
// MANY same-named bone nodes — one set per mesh part — plus long dead-end nested
// duplicate chains. `skeleton.bones`/PropertyBinding pick disconnected instances
// (rotating a thigh never moved its foot). The SHALLOWEST node per name, found by
// BFS from the root, forms one clean connected anatomical chain (dupes are inert
// dead-end tails). We bind/propagate exclusively against this canonical set.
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

function isMixamoGroup(group) {
  let found = false;
  group.traverse((c) => { if (/^mixamorig/i.test(c.name)) found = true; });
  return found;
}

/** Unity / generic humanoid (Hips, Spine, LeftArm, …) — e.g. heavy rifle pack. */
function isSimpleHumanoidGroup(group) {
  let hips = false, arm = false;
  group.traverse((c) => {
    if (!c.isBone) return;
    if (/^Hips$/i.test(c.name)) hips = true;
    if (/^(Left|Right)(Arm|UpperArm|Hand)$/i.test(c.name)) arm = true;
  });
  return hips && arm;
}

/** Human Crafting Animations FREE (B-hips / B-thighL / …). */
function isCraftingHumanoidGroup(group) {
  let hips = false;
  group.traverse((c) => {
    if (c.isBone && /^B-hips$/i.test(c.name)) hips = true;
  });
  return hips;
}

function isRetargetableGroup(group) {
  return isMixamoGroup(group) || isSimpleHumanoidGroup(group) || isCraftingHumanoidGroup(group);
}

/**
 * Resolve source bone name for a Mixamo-keyed map entry.
 * Tries mixamorig* first, then Unity humanoid aliases (Hips, Spine, LeftArm…).
 */
const SRC_NAME_ALIASES = {
  mixamorigHips: ["mixamorigHips", "Hips", "B-hips"],
  mixamorigSpine: ["mixamorigSpine", "Spine", "Spine01", "Spine1", "B-spine", "B-chest"],
  mixamorigNeck: ["mixamorigNeck", "Neck", "B-neck"],
  mixamorigHead: ["mixamorigHead", "Head", "B-head"],
  mixamorigLeftShoulder: ["mixamorigLeftShoulder", "LeftShoulder", "B-shoulderL"],
  mixamorigLeftArm: ["mixamorigLeftArm", "LeftArm", "LeftUpperArm", "B-upperArmL"],
  mixamorigLeftForeArm: ["mixamorigLeftForeArm", "LeftForeArm", "LeftLowerArm", "B-forearmL"],
  mixamorigLeftHand: ["mixamorigLeftHand", "LeftHand", "B-handL"],
  mixamorigRightShoulder: ["mixamorigRightShoulder", "RightShoulder", "B-shoulderR"],
  mixamorigRightArm: ["mixamorigRightArm", "RightArm", "RightUpperArm", "B-upperArmR"],
  mixamorigRightForeArm: ["mixamorigRightForeArm", "RightForeArm", "RightLowerArm", "B-forearmR"],
  mixamorigRightHand: ["mixamorigRightHand", "RightHand", "B-handR"],
  mixamorigLeftUpLeg: ["mixamorigLeftUpLeg", "LeftUpLeg", "LeftUpperLeg", "B-thighL"],
  mixamorigLeftLeg: ["mixamorigLeftLeg", "LeftLeg", "LeftLowerLeg", "B-shinL"],
  mixamorigLeftFoot: ["mixamorigLeftFoot", "LeftFoot", "B-footL"],
  mixamorigLeftToeBase: ["mixamorigLeftToeBase", "LeftToeBase", "LeftToe", "B-toeL"],
  mixamorigRightUpLeg: ["mixamorigRightUpLeg", "RightUpLeg", "RightUpperLeg", "B-thighR"],
  mixamorigRightLeg: ["mixamorigRightLeg", "RightLeg", "RightLowerLeg", "B-shinR"],
  mixamorigRightFoot: ["mixamorigRightFoot", "RightFoot", "B-footR"],
  mixamorigRightToeBase: ["mixamorigRightToeBase", "RightToeBase", "RightToe", "B-toeR"],
};

function resolveSrcBone(srcBones, mixamoName) {
  const aliases = SRC_NAME_ALIASES[mixamoName] ?? [mixamoName];
  for (const n of aliases) {
    if (srcBones.has(n)) return n;
  }
  return null;
}

function boneDepth(b) {
  let d = 0, cur = b.parent;
  while (cur) { if (cur.isBone) d++; cur = cur.parent; }
  return d;
}

// ── Load the target ONCE; capture bind-pose world quaternions. ────────────────
// Optional: --target-glb=public/assets/reference/grudgelayers.glb (Retarget Lab asset)
// Target rebuilt from the measured bind pose in public/assets/skeleton-reference.json
// (extracted from the same BRB_Characters_customizable.FBX this baker normally loads),
// so a bake does not depend on that source FBX being present on disk.
function loadTargetFromReference(path) {
  const ref = JSON.parse(readFileSync(path, "utf8"));
  const root = new THREE.Group();
  const byName = new Map();
  const worldQ = new Map();
  const worldP = new Map();
  for (const b of [...ref.bones].sort((a, c) => a.depth - c.depth)) {
    const bone = new THREE.Bone();
    bone.name = b.name;
    const wq = new THREE.Quaternion(...b.bindQuat);
    const wp = new THREE.Vector3(...b.bindPos);
    worldQ.set(b.name, wq);
    worldP.set(b.name, wp);
    const parent = b.parent ? byName.get(b.parent) : null;
    if (parent) {
      const pq = worldQ.get(b.parent).clone().invert();
      bone.quaternion.copy(pq.clone().multiply(wq));
      bone.position.copy(wp.clone().sub(worldP.get(b.parent)).applyQuaternion(pq));
      parent.add(bone);
    } else {
      bone.quaternion.copy(wq);
      bone.position.copy(wp);
      root.add(bone);
    }
    byName.set(b.name, bone);
  }
  return root;
}
// Live Toon RTS human.glb skeleton as local TRS (public/assets/skeleton-reference-toon-human.json).
function loadTargetFromGlbRef(path) {
  const ref = JSON.parse(readFileSync(path, "utf8"));
  const root = new THREE.Group();
  const byName = new Map();
  for (const b of ref.bones) {
    const bone = new THREE.Bone();
    bone.name = THREE.PropertyBinding.sanitizeNodeName(b.name); // "Bip001 L Hand" -> "Bip001_L_Hand", as GLTFLoader does
    bone.position.fromArray(b.t);
    bone.quaternion.fromArray(b.r);
    bone.scale.fromArray(b.s);
    (b.parent ? byName.get(b.parent) : root).add(bone);
    byName.set(b.name, bone);
  }
  return root;
}
const TARGET_GLB_REF = process.env.BAKE_TARGET_GLB_REF;
const TARGET_REF = process.env.BAKE_TARGET_REF;
const targetRoot = TARGET_GLB_REF ? loadTargetFromGlbRef(TARGET_GLB_REF) : TARGET_REF ? loadTargetFromReference(TARGET_REF) : TARGET_GLB ? loadGLB(TARGET_GLB) : loadFBX(TARGET_FBX);
targetRoot.updateMatrixWorld(true);
const targetBones = canonicalBoneMap(targetRoot);
console.log(`[bake] target ${TARGET_REF ? `ref ${TARGET_REF}` : TARGET_GLB ? `GLB ${TARGET_GLB}` : TARGET_FBX}`);
const tgtBindWorld = new Map();
const tgtBindLocal = new Map();
const tgtBindPos = new Map();
targetBones.forEach((b, name) => {
  tgtBindWorld.set(name, b.getWorldQuaternion(new THREE.Quaternion()));
  tgtBindLocal.set(name, b.quaternion.clone());
  tgtBindPos.set(name, b.getWorldPosition(new THREE.Vector3()));
});
// Restore the AS-LOADED bind locals (NOT identity — canonical bones have
// non-identity bind rotations; clobbering them with identity collapses the rig).
function resetTargetToBind() {
  targetBones.forEach((b, name) => b.quaternion.copy(tgtBindLocal.get(name)));
  targetRoot.updateMatrixWorld(true);
}

console.log(`[bake] target ${targetBones.size} canonical bones; ${[...targetBones.keys()].filter((n) => BONE_MAP[n]).length} mappable`);

function retarget(srcRoot, clip) {
  srcRoot.updateMatrixWorld(true);
  const srcBones = canonicalBoneMap(srcRoot);

  // Source bind-pose world quats + positions (before applying any clip frame).
  const srcBindWorld = new Map();
  const srcBindPos = new Map();
  srcBones.forEach((b, name) => {
    srcBindWorld.set(name, b.getWorldQuaternion(new THREE.Quaternion()));
    srcBindPos.set(name, b.getWorldPosition(new THREE.Vector3()));
  });

  // Per-source-bone quaternion interpolant from the clip (drives ALL source
  // bones so the world chain propagates correctly).
  const srcInterp = new Map();
  for (const t of clip.tracks) {
    const dot = t.name.lastIndexOf(".");
    if (dot < 0 || t.name.slice(dot + 1) !== "quaternion") continue;
    srcInterp.set(t.name.slice(0, dot), t.createInterpolant());
  }

  // Build target/source bone pairs, parent-before-child.
  // Source: mixamorig* | Unity humanoid | Human Crafting B-* (via resolveSrcBone aliases).
  const pairs = [];
  for (const [tgtName, mixamoSrc] of Object.entries(BONE_MAP)) {
    const tgt = findMappedBone(targetBones, tgtName) || targetBones.get(tgtName);
    const srcName = resolveSrcBone(srcBones, mixamoSrc);
    if (!tgt || !srcName) continue;
    const src = srcBones.get(srcName);
    if (!src) continue;
    const sBind = srcBindWorld.get(src.name);
    const tBind = tgtBindWorld.get(tgt.name);
    if (!sBind || !tBind) continue;
    // qFix: rotate the target bind DIRECTION (bone -> mapped child) onto the source
    // bind DIRECTION, cancelling the T-pose(source) vs A-pose(target) rest gap.
    const qFix = new THREE.Quaternion();
    const tChild = CHILD_FOR_DIR[tgtName];
    const sChildMixamo = tChild ? BONE_MAP[tChild] : null;
    const sChildName = sChildMixamo ? resolveSrcBone(srcBones, sChildMixamo) : null;
    if (tChild && sChildName) {
      const tDir = tgtBindPos.get(tChild)?.clone().sub(tgtBindPos.get(tgtName));
      const sDir = srcBindPos.get(sChildName)?.clone().sub(srcBindPos.get(srcName));
      if (tDir && sDir && tDir.lengthSq() > 1e-8 && sDir.lengthSq() > 1e-8) {
        qFix.setFromUnitVectors(tDir.normalize(), sDir.normalize());
      }
    }
    pairs.push({ tgt, src, sBindInv: sBind.clone().invert(), qFix, tBind });
  }
  pairs.sort((a, b) => boneDepth(a.tgt) - boneDepth(b.tgt));

  const fps = 30;
  const numFrames = Math.max(2, Math.round(clip.duration * fps));
  const dt = clip.duration / (numFrames - 1);
  const times = new Float32Array(numFrames);
  const quats = pairs.map(() => new Float32Array(numFrames * 4));

  const qWorld = new THREE.Quaternion();
  const qParInv = new THREE.Quaternion();
  const qLocal = new THREE.Quaternion();
  const srcCur = new THREE.Quaternion();

  // Reset target to bind before sampling.
  resetTargetToBind();

  for (let f = 0; f < numFrames; f++) {
    const t = f * dt;
    times[f] = t;

    // Drive source skeleton at this time, propagate world matrices.
    for (const [name, interp] of srcInterp) {
      const b = srcBones.get(name);
      if (!b) continue;
      interp.evaluate(t);
      const r = interp.resultBuffer;
      b.quaternion.set(r[0], r[1], r[2], r[3]);
    }
    srcRoot.updateMatrixWorld(true);

    // World-delta transfer per pair (F3 + direction fix):
    //   tgtWorld = srcCur · inv(srcBind) · qFix · tgtBind
    // inv(srcBind)·tgtBind absorbs constant facing/roll differences; qFix re-aims
    // each target bone's bind DIRECTION onto the source's, so the T-pose(source)
    // vs A-pose(target) rest mismatch no longer swings the arms behind/together.
    for (let i = 0; i < pairs.length; i++) {
      const { tgt, src, sBindInv, qFix, tBind } = pairs[i];
      src.getWorldQuaternion(srcCur);
      qWorld.copy(srcCur).multiply(sBindInv).multiply(qFix).multiply(tBind);
      if (tgt.parent) {
        tgt.parent.getWorldQuaternion(qParInv).invert();
        qLocal.copy(qParInv).multiply(qWorld);
      } else {
        qLocal.copy(qWorld);
      }
      tgt.quaternion.copy(qLocal);
      tgt.updateMatrixWorld(true);
      quats[i][f * 4]     = qLocal.x;
      quats[i][f * 4 + 1] = qLocal.y;
      quats[i][f * 4 + 2] = qLocal.z;
      quats[i][f * 4 + 3] = qLocal.w;
    }
  }

  // Restore target to bind.
  resetTargetToBind();

  const tracks = pairs.map((p, i) =>
    new THREE.QuaternionKeyframeTrack(`${p.tgt.name}.quaternion`, times, quats[i]),
  );
  const out = new THREE.AnimationClip(clip.name || "clip", clip.duration, tracks);

  // motion diagnostic on the first track
  let moving = false;
  if (quats.length) {
    const a = quats[0].slice(0, 4), m = quats[0].slice((numFrames >> 1) * 4, (numFrames >> 1) * 4 + 4);
    moving = a.some((v, k) => Math.abs(v - m[k]) > 1e-3);
  }
  return { clip: out, pairs: pairs.length, frames: numFrames, moving };
}

// Some packs (Kevin Iglesias Archer/Soldier 2.0) are exported Z-up: hips sit at
// (0, ~2, -98) instead of (0, 98, ~2). The retarget transfers WORLD deltas, so a
// source rotated 90° about X collapses every pose. Detect from the hips bind and
// stand the source up before retargeting.
function fixUpAxis(group) {
  group.updateMatrixWorld(true);
  let hips = null;
  group.traverse((o) => { if (!hips && o.isBone && /(^|[:_ -])hips$|^B-hips$|Pelvis$/i.test(o.name)) hips = o; });
  if (!hips) return false;
  const p = hips.getWorldPosition(new THREE.Vector3());
  if (Math.abs(p.z) <= Math.abs(p.y) * 2) return false;
  group.rotation.x += p.z < 0 ? Math.PI / 2 : -Math.PI / 2;
  group.updateMatrixWorld(true);
  return true;
}

// ── Collect input files ───────────────────────────────────────────────────────
function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (p.includes(`${BAKED_DIR}`)) continue;
      out.push(...walk(p));
    } else if (/\.fbx$/i.test(name)) {
      out.push(p);
    }
  }
  return out;
}

const filters = process.argv.slice(2).filter((a) => !a.startsWith("--target-glb="));
const allFiles = walk(ANIMS_DIR).filter((p) => !p.includes("/baked/"));
const files = filters.length
  ? allFiles.filter((p) => filters.some((f) => p.toLowerCase().includes(f.toLowerCase())))
  : allFiles;

console.log(`[bake] ${files.length} candidate FBX (of ${allFiles.length})`);

let ok = 0, skipped = 0, failed = 0;
for (const file of files) {
  try {
    const src = loadFBX(file);
    if (!isRetargetableGroup(src)) { skipped++; continue; }
    fixUpAxis(src);
    const clip = src.animations[0];
    if (!clip) { console.warn(`[bake] no clip: ${file}`); skipped++; continue; }
    const { clip: baked, pairs, frames, moving } = retarget(src, clip);
    const rel = relative(ANIMS_DIR, file).replace(/\.fbx$/i, ".json");
    const outPath = join(BAKED_DIR, rel);
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, JSON.stringify(THREE.AnimationClip.toJSON(baked)));
    ok++;
    console.log(`[bake] ✓ ${rel}  pairs=${pairs} frames=${frames} motion=${moving ? "Y" : "n"}`);
  } catch (e) {
    failed++;
    console.error(`[bake] ✗ ${file}: ${e.message}`);
  }
}
console.log(`\n[bake] done: ${ok} baked, ${skipped} skipped (non-mixamo/empty), ${failed} failed`);
