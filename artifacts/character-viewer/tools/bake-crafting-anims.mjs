/**
 * Bake Human Crafting Animations FREE (B-* skeleton) → Toon Bip001 rotation-only JSON.
 * Uses CDN human.glb as target. Output: public/anims/baked/crafting/**
 *
 *   node tools/bake-crafting-anims.mjs
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

import { Blob as NodeBlob } from "node:buffer";

globalThis.self = globalThis;
globalThis.Blob = globalThis.Blob || NodeBlob;
if (typeof globalThis.window === "undefined") {
  globalThis.window = {
    URL: { createObjectURL: () => "blob:bake-stub", revokeObjectURL: () => {} },
  };
}
console.log("[bake-crafting] starting…");
THREE.TextureLoader.prototype.load = function () {
  return new THREE.Texture();
};
THREE.ImageLoader.prototype.load = function () {
  return {};
};

const PUBLIC = "public";
const ANIMS_DIR = join(PUBLIC, "anims");
const SRC_DIR = join(ANIMS_DIR, "uploads_crafting");
const BAKED_DIR = join(ANIMS_DIR, "baked", "crafting");

/** Bip001 (underscore names as in BRB/Toon exports) → Human Crafting B-* */
const BONE_MAP = {
  Bip001_Pelvis: "B-hips",
  Bip001_Spine: "B-spine",
  Bip001_Neck: "B-neck",
  Bip001_Head: "B-head",
  Bip001_L_Clavicle: "B-shoulderL",
  Bip001_L_UpperArm: "B-upperArmL",
  Bip001_L_Forearm: "B-forearmL",
  Bip001_L_Hand: "B-handL",
  Bip001_R_Clavicle: "B-shoulderR",
  Bip001_R_UpperArm: "B-upperArmR",
  Bip001_R_Forearm: "B-forearmR",
  Bip001_R_Hand: "B-handR",
  Bip001_L_Thigh: "B-thighL",
  Bip001_L_Calf: "B-shinL",
  Bip001_L_Foot: "B-footL",
  Bip001_L_Toe0: "B-toeL",
  Bip001_R_Thigh: "B-thighR",
  Bip001_R_Calf: "B-shinR",
  Bip001_R_Foot: "B-footR",
  Bip001_R_Toe0: "B-toeR",
};

const CHILD_FOR_DIR = {
  Bip001_Spine: "Bip001_Neck",
  Bip001_Neck: "Bip001_Head",
  Bip001_L_Clavicle: "Bip001_L_UpperArm",
  Bip001_L_UpperArm: "Bip001_L_Forearm",
  Bip001_L_Forearm: "Bip001_L_Hand",
  Bip001_R_Clavicle: "Bip001_R_UpperArm",
  Bip001_R_UpperArm: "Bip001_R_Forearm",
  Bip001_R_Forearm: "Bip001_R_Hand",
  Bip001_L_Thigh: "Bip001_L_Calf",
  Bip001_L_Calf: "Bip001_L_Foot",
  Bip001_R_Thigh: "Bip001_R_Calf",
  Bip001_R_Calf: "Bip001_R_Foot",
};

function loadFBX(path) {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new FBXLoader().parse(ab, "");
}

function canonicalBoneMap(group) {
  const map = new Map();
  const q = [...group.children];
  while (q.length) {
    const n = q.shift();
    if (n.isBone && !map.has(n.name)) map.set(n.name, n);
    // Also index underscore↔space for Toon
    if (n.isBone) {
      const spaced = n.name.replace(/_/g, " ");
      if (!map.has(spaced)) map.set(spaced, n);
      const underscored = n.name.replace(/ /g, "_");
      if (!map.has(underscored)) map.set(underscored, n);
    }
    q.push(...n.children);
  }
  return map;
}

function boneDepth(b) {
  let d = 0,
    cur = b.parent;
  while (cur) {
    if (cur.isBone) d++;
    cur = cur.parent;
  }
  return d;
}

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (/\.fbx$/i.test(name)) out.push(p);
  }
  return out;
}

const TARGET_FBX =
  process.env.CRAFTING_TARGET_FBX ||
  "C:/Users/nugye/Desktop/FRESH GRUDGE/Assets/Toon_RTS/Barbarians/models/BRB_Characters_customizable.FBX";

async function main() {
  console.log(`[bake-crafting] target fbx=${TARGET_FBX}`);
  const targetRoot = loadFBX(TARGET_FBX);
  targetRoot.updateMatrixWorld(true);
  const targetBones = canonicalBoneMap(targetRoot);
  console.log(`[bake-crafting] target bones=${targetBones.size}`);

  const tgtBindWorld = new Map();
  const tgtBindLocal = new Map();
  const tgtBindPos = new Map();
  targetBones.forEach((b, name) => {
    // Prefer underscore Bip001 keys once
    if (name.includes(" ") && targetBones.has(name.replace(/ /g, "_"))) return;
    tgtBindWorld.set(b.name, b.getWorldQuaternion(new THREE.Quaternion()));
    tgtBindLocal.set(b.name, b.quaternion.clone());
    tgtBindPos.set(b.name, b.getWorldPosition(new THREE.Vector3()));
  });

  function resetTargetToBind() {
    targetBones.forEach((b) => {
      const q = tgtBindLocal.get(b.name);
      if (q) b.quaternion.copy(q);
    });
    targetRoot.updateMatrixWorld(true);
  }

  function resolveTgt(name) {
    return (
      targetBones.get(name) ||
      targetBones.get(name.replace(/_/g, " ")) ||
      targetBones.get(name.replace(/ /g, "_"))
    );
  }

  function retarget(srcRoot, clip) {
    srcRoot.updateMatrixWorld(true);
    const srcBones = canonicalBoneMap(srcRoot);
    const srcBindWorld = new Map();
    const srcBindPos = new Map();
    srcBones.forEach((b, name) => {
      srcBindWorld.set(name, b.getWorldQuaternion(new THREE.Quaternion()));
      srcBindPos.set(name, b.getWorldPosition(new THREE.Vector3()));
    });

    const srcInterp = new Map();
    for (const t of clip.tracks) {
      const dot = t.name.lastIndexOf(".");
      if (dot < 0 || t.name.slice(dot + 1) !== "quaternion") continue;
      srcInterp.set(t.name.slice(0, dot), t.createInterpolant());
    }

    const pairs = [];
    for (const [tgtName, srcName] of Object.entries(BONE_MAP)) {
      const tgt = resolveTgt(tgtName);
      const src = srcBones.get(srcName);
      if (!tgt || !src) continue;
      const sBind = srcBindWorld.get(src.name);
      const tBind = tgtBindWorld.get(tgt.name);
      if (!sBind || !tBind) continue;
      const qFix = new THREE.Quaternion();
      const tChildName = CHILD_FOR_DIR[tgtName];
      const sChildName = tChildName ? BONE_MAP[tChildName] : null;
      if (tChildName && sChildName) {
        const tChild = resolveTgt(tChildName);
        const tDir = tChild && tgtBindPos.get(tChild.name)?.clone().sub(tgtBindPos.get(tgt.name));
        const sDir = srcBindPos.get(sChildName)?.clone().sub(srcBindPos.get(srcName));
        if (tDir && sDir && tDir.lengthSq() > 1e-8 && sDir.lengthSq() > 1e-8) {
          qFix.setFromUnitVectors(tDir.normalize(), sDir.normalize());
        }
      }
      pairs.push({ tgt, src, sBindInv: sBind.clone().invert(), qFix, tBind });
    }
    pairs.sort((a, b) => boneDepth(a.tgt) - boneDepth(b.tgt));
    if (pairs.length < 8) throw new Error(`too few pairs (${pairs.length})`);

    const fps = 30;
    const numFrames = Math.max(2, Math.round(clip.duration * fps));
    const dt = clip.duration / (numFrames - 1);
    const times = new Float32Array(numFrames);
    const quats = pairs.map(() => new Float32Array(numFrames * 4));
    const qWorld = new THREE.Quaternion();
    const qParInv = new THREE.Quaternion();
    const qLocal = new THREE.Quaternion();
    const srcCur = new THREE.Quaternion();
    resetTargetToBind();

    for (let f = 0; f < numFrames; f++) {
      const t = f * dt;
      times[f] = t;
      for (const [name, interp] of srcInterp) {
        const b = srcBones.get(name);
        if (!b) continue;
        interp.evaluate(t);
        const r = interp.resultBuffer;
        b.quaternion.set(r[0], r[1], r[2], r[3]);
      }
      srcRoot.updateMatrixWorld(true);
      for (let i = 0; i < pairs.length; i++) {
        const { tgt, src, sBindInv, qFix, tBind } = pairs[i];
        src.getWorldQuaternion(srcCur);
        qWorld.copy(srcCur).multiply(sBindInv).multiply(qFix).multiply(tBind);
        if (tgt.parent) {
          tgt.parent.getWorldQuaternion(qParInv).invert();
          qLocal.copy(qParInv).multiply(qWorld);
        } else qLocal.copy(qWorld);
        tgt.quaternion.copy(qLocal);
        tgt.updateMatrixWorld(true);
        quats[i][f * 4] = qLocal.x;
        quats[i][f * 4 + 1] = qLocal.y;
        quats[i][f * 4 + 2] = qLocal.z;
        quats[i][f * 4 + 3] = qLocal.w;
      }
    }
    resetTargetToBind();
    const tracks = pairs.map(
      (p, i) =>
        new THREE.QuaternionKeyframeTrack(`${p.tgt.name.replace(/ /g, "_")}.quaternion`, times, quats[i]),
    );
    return {
      clip: new THREE.AnimationClip(clip.name || "clip", clip.duration, tracks),
      pairs: pairs.length,
      frames: numFrames,
    };
  }

  const files = walk(SRC_DIR);
  console.log(`[bake-crafting] ${files.length} FBX under uploads_crafting`);
  let ok = 0,
    failed = 0;
  for (const file of files) {
    try {
      const src = loadFBX(file);
      const clip = src.animations[0];
      if (!clip) throw new Error("no clip");
      const { clip: baked, pairs, frames } = retarget(src, clip);
      const rel = relative(SRC_DIR, file).replace(/\.fbx$/i, ".json");
      const outPath = join(BAKED_DIR, rel);
      mkdirSync(dirname(outPath), { recursive: true });
      writeFileSync(outPath, JSON.stringify(THREE.AnimationClip.toJSON(baked)));
      ok++;
      console.log(`[bake-crafting] ✓ crafting/${rel} pairs=${pairs} frames=${frames}`);
    } catch (e) {
      failed++;
      console.error(`[bake-crafting] ✗ ${file}: ${e.message}`);
    }
  }
  console.log(`\n[bake-crafting] done: ${ok} baked, ${failed} failed → ${BAKED_DIR}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
