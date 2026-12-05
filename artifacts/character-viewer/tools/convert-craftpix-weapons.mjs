#!/usr/bin/env node
/**
 * Craftpix low-poly weapon FBX → hand-ready GLB in the Toon RTS container frame.
 *
 * The Toon RTS kits parent weapons rigidly under R_hand_container /
 * L_hand_container / L_shield_container with an identity transform. Measured
 * from the live human.glb, a built-in weapon's geometry in container space is:
 *   - blade / head along +X, pommel at about −0.11 (grip at the origin),
 *   - thin (flat) axis along Y,
 *   - axe heads extend toward −Z,
 *   - staffs and bows (left hand) gripped at their middle,
 *   - shields: thickness along +X from ~0, face in the Y/Z plane, centred.
 * This tool re-orients, scales and re-origins every Craftpix model to that
 * frame so it can be added under the container with no per-weapon offsets.
 *
 * Usage:
 *   node tools/convert-craftpix-weapons.mjs <srcDir> <outDir>
 * Writes <outDir>/<pack>/<name>.glb and <outDir>/craftpix-weapons.json.
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, basename, dirname, relative } from "node:path";

globalThis.self = globalThis;
globalThis.window = { URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} } };
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
THREE.ImageLoader.prototype.load = function () { return {}; };
console.warn = () => {};

const [SRC, OUT] = process.argv.slice(2);
if (!SRC || !OUT) { console.error("usage: convert-craftpix-weapons.mjs <srcDir> <outDir>"); process.exit(1); }

// Target lengths in container units, matched to the built-in Toon weapons.
const FAMILY = {
  sword:    { hand: "R_hand_container", length: 0.44, grip: 0.25, slot: "mainhand" },
  dagger:   { hand: "R_hand_container", length: 0.26, grip: 0.30, slot: "mainhand" },
  axe:      { hand: "R_hand_container", length: 0.40, grip: 0.28, slot: "mainhand", headNegZ: true },
  hammer:   { hand: "R_hand_container", length: 0.38, grip: 0.28, slot: "mainhand" },
  mace:     { hand: "R_hand_container", length: 0.38, grip: 0.28, slot: "mainhand" },
  baton:    { hand: "R_hand_container", length: 0.34, grip: 0.28, slot: "mainhand" },
  polearm:  { hand: "R_hand_container", length: 0.80, grip: 0.41, slot: "twohand", headNegZ: true },
  spear:    { hand: "R_hand_container", length: 0.78, grip: 0.41, slot: "twohand" },
  crossbow: { hand: "R_hand_container", length: 0.45, grip: 0.35, slot: "twohand" },
  bow:      { hand: "L_hand_container", length: 0.60, grip: 0.50, slot: "offhand" },
  shield:   { hand: "L_shield_container", length: 0.38, grip: 0, slot: "offhand", shield: true },
};

function familyOf(pack, name) {
  const n = name.toLowerCase();
  if (/arrow|catapult|ram|target|dartboard|stone|big_crossbow|ballista/.test(n)) return null; // not handheld
  if (/shield/.test(n) || pack === "shield") return "shield";
  if (/crossb[o0]w/.test(n) || pack === "crossbow") return "crossbow";
  if (/\bbow|_bow|bow_/.test(n)) return "bow";
  if (/halbert|halberd|poleaxe|polearm/.test(n) || pack === "polearm") return "polearm";
  if (/spear/.test(n)) return "spear";
  if (/dagger/.test(n) || pack === "free-dagger") return "dagger";
  if (/hammer/.test(n) || pack === "free-hammer") return "hammer";
  if (/mace/.test(n)) return "mace";
  if (/baton/.test(n)) return "baton";
  if (/axe/.test(n) || pack === "poleaxe-and-axe") return "axe";
  if (/sword/.test(n) || pack === "free-sword") return "sword";
  return null;
}

function walk(d) {
  const o = [];
  for (const f of readdirSync(d)) {
    const p = join(d, f);
    statSync(p).isDirectory() ? o.push(...walk(p)) : o.push(p);
  }
  return o;
}

function loadMerged(file) {
  const b = readFileSync(file);
  const g = new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), "");
  g.updateMatrixWorld(true);
  const pos = [], nor = [], uv = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    let geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    if (!geo.getAttribute("normal")) geo.computeVertexNormals();
    const p = geo.getAttribute("position"), n = geo.getAttribute("normal"), t = geo.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
    }
  });
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/**
 * Re-orient into the container frame. Every Craftpix weapon pack ships the
 * same authoring frame (measured): Y-up, handle/butt resting on y = 0, head at
 * +Y, axe heads toward −X, flat axis Z, shield fronts toward −Z. So this is a
 * fixed rotation, not a guess:
 *   weapons  (x, y, z) → (y, z, x)   blade +X, flat Y, axe head −Z  (cyclic = proper rotation)
 *   shields  (x, y, z) → (−z, y, x)  face out along +X, height Y     (det +1)
 */
function orient(geo, fam) {
  geo.computeBoundingBox();
  const src = geo.boundingBox.clone(), ext = src.getSize(new THREE.Vector3()).toArray();
  const P = geo.getAttribute("position"), N = geo.getAttribute("normal");
  const out = new Float32Array(P.count * 3), outN = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
    if (fam.shield) { out.set([-z, y, x], i * 3); outN.set([-nz, ny, nx], i * 3); }
    else { out.set([y, z, x], i * 3); outN.set([ny, nz, nx], i * 3); }
  }
  const g2 = new THREE.BufferGeometry();
  g2.setAttribute("position", new THREE.BufferAttribute(out, 3));
  g2.setAttribute("normal", new THREE.BufferAttribute(outN, 3));
  g2.setAttribute("uv", geo.getAttribute("uv"));
  g2.computeBoundingBox();
  if (fam.headNegZ) {
    // Axe/halberd blades must point to −Z. Mean Z of the top 25% (head end); if it
    // sits on +Z, spin 180° about X (y→−y, z→−z) — a rotation, so no mirroring.
    const bx = g2.boundingBox, cut = bx.max.x - (bx.max.x - bx.min.x) * 0.25, pa = g2.getAttribute("position").array;
    let sum = 0, n = 0, mid = (bx.min.z + bx.max.z) / 2;
    for (let i = 0; i < pa.length; i += 3) if (pa[i] > cut) { sum += pa[i + 2] - mid; n++; }
    if (n && sum / n > 0) { const na = g2.getAttribute("normal").array; for (const a of [pa, na]) for (let i = 0; i < a.length; i += 3) { a[i + 1] = -a[i + 1]; a[i + 2] = -a[i + 2]; } g2.computeBoundingBox(); }
  }
  const s2 = g2.boundingBox.getSize(new THREE.Vector3());
  const scale = fam.shield ? fam.length / s2.y : fam.length / s2.x;
  g2.scale(scale, scale, scale);
  g2.computeBoundingBox();
  const b3 = g2.boundingBox;
  if (fam.shield) g2.translate(-b3.min.x, -(b3.min.y + b3.max.y) / 2, -(b3.min.z + b3.max.z) / 2);
  // Grip sits fam.grip of the way up from the butt; keep the cross-section centred on the bone.
  else g2.translate(-(b3.min.x + (b3.max.x - b3.min.x) * fam.grip), -(b3.min.y + b3.max.y) / 2, -(b3.min.z + b3.max.z) / 2 * (fam.headNegZ ? 0 : 1));
  g2.computeBoundingBox();
  return {
    geo: g2,
    report: { srcSize: ext.map((v) => +v.toFixed(3)), scale: +scale.toFixed(5), bbox: { min: g2.boundingBox.min.toArray().map((v) => +v.toFixed(3)), max: g2.boundingBox.max.toArray().map((v) => +v.toFixed(3)) } },
  };
}

/** Minimal GLB writer: one mesh, one primitive, embedded PNG base colour. */
function writeGlb(path, geo, pngBytes, name) {
  const pos = geo.getAttribute("position").array, nor = geo.getAttribute("normal").array, uvA = geo.getAttribute("uv").array;
  const uv = new Float32Array(uvA.length);
  for (let i = 0; i < uvA.length; i += 2) { uv[i] = uvA[i]; uv[i + 1] = 1 - uvA[i + 1]; } // FBX v-up → glTF v-down
  const pad = (n) => (n + 3) & ~3;
  const parts = [Buffer.from(pos.buffer, pos.byteOffset, pos.byteLength), Buffer.from(nor.buffer, nor.byteOffset, nor.byteLength), Buffer.from(uv.buffer), pngBytes];
  const views = []; let off = 0;
  const chunks = [];
  for (const p of parts) { views.push({ buffer: 0, byteOffset: off, byteLength: p.length }); chunks.push(p, Buffer.alloc(pad(p.length) - p.length)); off += pad(p.length); }
  views[0].target = views[1].target = views[2].target = 34962;
  const bin = Buffer.concat(chunks);
  const bb = geo.boundingBox;
  const count = pos.length / 3;
  const json = {
    asset: { version: "2.0", generator: "grudge convert-craftpix-weapons" },
    scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ name, mesh: 0 }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, material: 0 }] }],
    materials: [{ name: `${name}_mat`, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 } }],
    textures: [{ source: 0, sampler: 0 }],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    images: [{ bufferView: 3, mimeType: "image/png" }],
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: "VEC3", min: bb.min.toArray(), max: bb.max.toArray() },
      { bufferView: 1, componentType: 5126, count, type: "VEC3" },
      { bufferView: 2, componentType: 5126, count, type: "VEC2" },
    ],
    bufferViews: views,
    buffers: [{ byteLength: bin.length }],
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc(pad(js.length) - js.length, 0x20)]);
  const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([header, jh, js, bh, bin]));
}

const catalog = [];
const seen = new Set();
const fails = [];
for (const file of walk(SRC).filter((f) => /\.fbx$/i.test(f)).sort()) {
  const pack = relative(SRC, file).split("/")[0];
  const raw = basename(file).replace(/\.fbx$/i, "");
  if (/_rig$/i.test(raw) || /rig/i.test(raw) && pack === "medieval-weapons") continue; // rigged duplicates
  const fam = familyOf(pack, raw);
  if (!fam) continue;
  const id = `craftpix_${pack.replace(/-/g, "_")}_${raw.replace(/^_+/, "").toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
  if (seen.has(id)) continue;
  seen.add(id);
  const texDir = join(SRC, pack);
  const tex = walk(texDir).find((f) => /\.png$/i.test(f));
  try {
    const merged = loadMerged(file);
    if (!merged) { fails.push(`${id}: no mesh`); continue; }
    const { geo, report } = orient(merged, FAMILY[fam]);
    const rel = `${pack}/${id}.glb`;
    writeGlb(join(OUT, rel), geo, readFileSync(tex), id);
    catalog.push({ id, family: fam, pack, source: relative(SRC, file), glb: rel, attach: FAMILY[fam].hand, slot: FAMILY[fam].slot, triangles: geo.getAttribute("position").count / 3, ...report });
  } catch (e) {
    fails.push(`${id}: ${e.message}`);
  }
}
writeFileSync(join(OUT, "craftpix-weapons.json"), JSON.stringify({ generated: new Date().toISOString(), frame: "Toon RTS hand container (blade +X, flat Y, grip at origin)", license: "https://craftpix.net/file-licenses/", count: catalog.length, weapons: catalog }, null, 1));
const byFam = catalog.reduce((a, w) => ((a[w.family] = (a[w.family] || 0) + 1), a), {});
console.log(`converted ${catalog.length}`, byFam, fails.length ? `failed ${fails.length}: ${fails.slice(0, 5).join(" | ")}` : "");
