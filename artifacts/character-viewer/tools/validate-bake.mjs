// ─────────────────────────────────────────────────────────────────────────────
// Numeric sanity check for baked Bip001 clips (no WebGL available to eyeball).
//
// Applies each baked clip to the real BRB skeleton (rotation-only, so segment
// lengths come from the bind) and asserts the figure stays anatomically sane:
//   • no NaN/Inf in any keyframe
//   • across all sampled frames the Head stays on the +up side of the Pelvis and
//     the Feet stay on the −up side (catches the old "collapse / 90° twist" bug)
//   • standing height never collapses toward zero
//
// Run from the artifact dir:  node tools/validate-bake.mjs [filter ...]
// ─────────────────────────────────────────────────────────────────────────────
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
THREE.ImageLoader.prototype.load = function () { return {}; };

const BAKED_DIR = "public/anims/baked";
const TARGET_FBX = "public/assets/barbarians/models/characters/BRB_Characters_customizable.FBX";

function loadFBX(path) {
  const buf = readFileSync(path);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new FBXLoader().parse(ab, "");
}
// Shallowest-per-name canonical chain (see bake-anims.mjs for why).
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
function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (p.endsWith(".json")) out.push(p);
  }
  return out;
}

const target = loadFBX(TARGET_FBX);
target.updateMatrixWorld(true);
const bones = canonicalBoneMap(target);
const bindLocal = new Map();
bones.forEach((b, name) => bindLocal.set(name, b.quaternion.clone()));

const Head = bones.get("Bip001_Head");
const Pelvis = bones.get("Bip001_Pelvis");
const LFoot = bones.get("Bip001_L_Foot");
const RFoot = bones.get("Bip001_R_Foot");

// Restore AS-LOADED bind locals (canonical bones are NOT identity at bind).
function resetBind() { bones.forEach((b, name) => b.quaternion.copy(bindLocal.get(name))); target.updateMatrixWorld(true); }
function wp(b) { return b.getWorldQuaternion ? b.getWorldPosition(new THREE.Vector3()) : null; }

// Up axis from bind: axis where |Head - Foot| is largest.
resetBind();
const bHead = wp(Head), bFoot = wp(LFoot);
const diff = new THREE.Vector3().subVectors(bHead, bFoot);
const axis = ["x", "y", "z"].reduce((a, k) => (Math.abs(diff[k]) > Math.abs(diff[a]) ? k : a), "x");
const upSign = Math.sign(diff[axis]);
const bindHeight = Math.abs(diff[axis]);
console.log(`[validate] up axis=${axis} sign=${upSign > 0 ? "+" : "-"} bindHeight=${bindHeight.toFixed(2)}`);

const filters = process.argv.slice(2);
let files = walk(BAKED_DIR);
if (filters.length) files = files.filter((p) => filters.some((f) => p.toLowerCase().includes(f.toLowerCase())));

let pass = 0, fail = 0;
for (const file of files) {
  const rel = relative(BAKED_DIR, file);
  let clip;
  try { clip = THREE.AnimationClip.parse(JSON.parse(readFileSync(file, "utf8"))); }
  catch (e) { console.error(`[validate] ✗ ${rel}: parse ${e.message}`); fail++; continue; }

  const interps = new Map();
  let nan = false;
  for (const t of clip.tracks) {
    if (t.values.some((v) => !Number.isFinite(v))) nan = true;
    const name = t.name.slice(0, t.name.lastIndexOf("."));
    interps.set(name, t.createInterpolant());
  }

  const N = 12;
  let minHeight = Infinity, headOk = true, feetOk = true;
  for (let i = 0; i < N; i++) {
    const t = clip.duration * (i / (N - 1));
    resetBind();
    for (const [name, interp] of interps) {
      const b = bones.get(name);
      if (!b) continue;
      interp.evaluate(t);
      const r = interp.resultBuffer;
      b.quaternion.set(r[0], r[1], r[2], r[3]);
    }
    target.updateMatrixWorld(true);
    const h = wp(Head), p = wp(Pelvis), lf = wp(LFoot), rf = wp(RFoot);
    if (upSign * (h[axis] - p[axis]) <= 0) headOk = false;
    const footUp = upSign * (Math.min(upSign * lf[axis], upSign * rf[axis]) - upSign * p[axis]);
    if (upSign * ((lf[axis] + rf[axis]) / 2 - p[axis]) >= 0) feetOk = false;
    minHeight = Math.min(minHeight, Math.abs(h[axis] - (lf[axis] + rf[axis]) / 2));
    void footUp;
  }

  // Death / knockdown / fall / roll / land clips legitimately put the body on the
  // ground, so the "stay upright" assertions don't apply — only check finiteness.
  const ground = /death|dying|die|knock|fall|roll|land|ground|getup|get up|stand up/i.test(rel);
  const collapsed = minHeight < bindHeight * 0.4;
  const good = ground ? !nan : (!nan && headOk && feetOk && !collapsed);
  if (good) { pass++; console.log(`[validate] ✓ ${rel}  minH=${minHeight.toFixed(2)}${ground ? " (ground clip: upright check skipped)" : ""}`); }
  else {
    fail++;
    console.error(`[validate] ✗ ${rel}  ${nan ? "NaN " : ""}${!headOk ? "headBelowPelvis " : ""}${!feetOk ? "feetAbovePelvis " : ""}${collapsed ? `collapsed(minH=${minHeight.toFixed(2)})` : ""}`);
  }
}
console.log(`\n[validate] ${pass} pass, ${fail} fail of ${files.length}`);
