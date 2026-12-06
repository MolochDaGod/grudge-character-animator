#!/usr/bin/env node
/**
 * Low-poly weapon packs (Craftpix, Fantasy Armory, Kickin It) → hand-ready GLBs
 * in the Toon RTS container frame.
 *
 * Toon RTS kits hold weapons as rigid children of R_hand_container /
 * L_hand_container / L_shield_container with an identity transform. Measured
 * from the live human.glb, a built-in weapon's geometry in container space is:
 *   - blade / head along +X, grip at the origin (sword pommel about −0.11),
 *   - flat axis along Y, axe heads toward −Z,
 *   - staffs and bows (left hand) gripped at their middle,
 *   - shields: thickness along +X from 0, face in the Y/Z plane, centred.
 * Built-in lengths: sword ~0.43, axe ~0.35-0.43, hammer ~0.28-0.41, spear ~0.77, staff ~0.70-0.75.
 * Built-in grips: sword just under the guard, axe ~33% up, hammer ~30-38%, spear ~41%, staff/bow mid.
 *
 * Source frames (measured per pack, see PACKS):
 *   yup   — Craftpix + Fantasy Armory: Y-up, butt on y = 0, head at +Y.
 *   zgrip — Kickin It: long axis Z, origin already at the grip, head on the far side.
 *
 * Sizing: each family has a reference source length that maps to the built-in
 * length; an item scales in proportion (a greatsword is longer than an arming
 * sword) inside a clamp, so nothing dwarfs the character.
 *
 * Usage: node tools/convert-hand-weapons.mjs <srcDir> <outDir> [--sheet <dir>]
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync, copyFileSync } from "node:fs";
import { join, basename, dirname, relative } from "node:path";

globalThis.self = globalThis;
globalThis.window = { URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} } };
THREE.TextureLoader.prototype.load = function () { return new THREE.Texture(); };
THREE.ImageLoader.prototype.load = function () { return {}; };
console.warn = () => {};

const args = process.argv.slice(2);
const SRC = args[0], OUT = args[1];
const SHEET = args.includes("--sheet") ? args[args.indexOf("--sheet") + 1] : null;
if (!SRC || !OUT) { console.error("usage: convert-hand-weapons.mjs <srcDir> <outDir> [--sheet dir]"); process.exit(1); }

// builtin: container length of the kit's own weapon; ref: typical source length (cm) for it.
const FAMILY = {
  sword:    { hand: "R_hand_container",   builtin: 0.44, ref: 90,  min: 0.34, max: 0.70, grip: "guard", fallbackGrip: 0.25 },
  dagger:   { hand: "R_hand_container",   builtin: 0.26, ref: 45,  min: 0.18, max: 0.34, grip: "guard", fallbackGrip: 0.30 },
  axe:      { hand: "R_hand_container",   builtin: 0.40, ref: 75,  min: 0.30, max: 0.72, grip: 0.33, headNegZ: true },
  hammer:   { hand: "R_hand_container",   builtin: 0.36, ref: 82,  min: 0.28, max: 0.66, grip: 0.32 },
  mace:     { hand: "R_hand_container",   builtin: 0.36, ref: 80,  min: 0.28, max: 0.60, grip: 0.32 },
  polearm:  { hand: "R_hand_container",   builtin: 0.80, ref: 205, min: 0.65, max: 0.98, grip: 0.40, headNegZ: true },
  spear:    { hand: "R_hand_container",   builtin: 0.78, ref: 200, min: 0.62, max: 0.98, grip: 0.40 },
  staff:    { hand: "L_hand_container",   builtin: 0.78, ref: 190, min: 0.62, max: 0.95, grip: 0.50 },
  crossbow: { hand: "R_hand_container",   builtin: 0.45, ref: 85,  min: 0.38, max: 0.56, grip: 0.35 },
  bow:      { hand: "L_hand_container",   builtin: 0.60, ref: 110, min: 0.45, max: 0.80, grip: 0.50, symmetric: true },
  shield:   { hand: "L_shield_container", builtin: 0.40, ref: 95,  min: 0.30, max: 0.52, shield: true },
};
const GROUP = { bow: "weapon_l", staff: "weapon_l", shield: "shield" };
const TWO_HAND_AT = { sword: 0.6, axe: 0.58, hammer: 0.55, mace: 0.55, polearm: 0, spear: 0, crossbow: 0, staff: 0, bow: 0 };

// pack dir → frame, label, licence. Dirs not listed default to Craftpix yup.
const PACKS = {
  "Low Poly Weapon Pack with Image Texture - by Kickin It Studios": { key: "kickinit", frame: "zgrip", label: "Kickin It", license: "Kickin It Studios pack licence (see README in the pack)", tex: /Weapon Texture\.png$/ },
  FantasyArmoryFBX: { key: "fantasyarmory", frame: "yup", label: "Fantasy Armory", license: "Fantasy Armory pack licence", tex: /MAIN_TEXTURE\.png$/ },
};
const CRAFTPIX_LICENSE = "https://craftpix.net/file-licenses/";

function familyOf(name) {
  const n = name.toLowerCase().replace(/weapons for itch with image texture\.fbx_/, "");
  if (/shield/.test(n)) return "shield";
  if (/arrow|bag|catapult|battering|bettering|ram\b|target|dartboard|stone|rock|pebble|stand|rack|quiver|big_crossbow|bigcro|ballista|hoe|string/.test(n)) return null;
  if (/crossb[o0]w/.test(n)) return "crossbow";
  if (/(^|[_\s])bow/.test(n)) return "bow";
  if (/cane|staff|wand/.test(n)) return "staff";
  if (/halbert|halberd|hallbert|halpert|poleaxe|polearm|greataxe_(19|2[0-4])/.test(n)) return "polearm";
  if (/spear|spair|lance|pitchfork|trident/.test(n)) return "spear";
  if (/dagger|knife|shiv|kukri/.test(n)) return "dagger";
  if (/hammer|mallet/.test(n)) return "hammer";
  if (/mace|club|bat\b|baton|morning/.test(n)) return "mace";
  if (/(^|_)ax|axe|hatchet/.test(n)) return "axe";
  if (/sword|cutlass|scimitar|falchion|kopesh|khopesh|kriegmesser|blade|macuahuitl|saber|sabre|katana/.test(n)) return "sword";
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
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    geo.applyMatrix4(o.matrixWorld);
    if (!geo.getAttribute("normal")) geo.computeVertexNormals();
    const p = geo.getAttribute("position"), n = geo.getAttribute("normal"), t = geo.getAttribute("uv");
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
    }
  });
  return pos.length ? { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv) } : null;
}

const ext3 = (p) => {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[i + k]); mx[k] = Math.max(mx[k], p[i + k]); }
  return { mn, mx, size: [0, 1, 2].map((k) => mx[k] - mn[k]) };
};

/** Apply a signed axis permutation: out[k] = sign[k] * in[axis[k]]. */
function permute(src, axis, sign) {
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 3) for (let k = 0; k < 3; k++) out[i + k] = sign[k] * src[i + axis[k]];
  return out;
}
function det(axis, sign) {
  const m = [0, 1, 2].map((r) => [0, 1, 2].map((c) => (axis[r] === c ? sign[r] : 0)));
  return m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
}

/** Grip for blades: halfway between the butt and the crossguard (first wide slice). */
function guardGrip(pos, len, fallback) {
  const N = 40, w = new Array(N).fill(0).map(() => [Infinity, -Infinity]);
  for (let i = 0; i < pos.length; i += 3) {
    const s = Math.min(N - 1, Math.max(0, Math.floor(((pos[i] - 0) / len) * N)));
    w[s][0] = Math.min(w[s][0], pos[i + 2]); w[s][1] = Math.max(w[s][1], pos[i + 2]);
  }
  const width = w.map(([a, b]) => (b > a ? b - a : 0));
  const early = width.slice(1, Math.floor(N * 0.35)).filter((v) => v > 0);
  if (!early.length) return fallback;
  const handle = Math.min(...early);
  // Kit swords (WK_weapon_sword_A/B) put the grip origin just under the guard, ~90% up the handle.
  for (let s = 2; s < Math.floor(N * 0.45); s++) if (width[s] > handle * 2.2) return Math.max(0.08, (s / N) * 0.88);
  return fallback;
}


/** Slice profile along X: per slice [minZ,maxZ,minY,maxY]. */
function profile(pos, N = 40) {
  const e = ext3(pos), sl = Array.from({ length: N }, () => [Infinity, -Infinity, Infinity, -Infinity]);
  for (let i = 0; i < pos.length; i += 3) {
    const k = Math.min(N - 1, Math.max(0, Math.floor(((pos[i] - e.mn[0]) / (e.size[0] || 1)) * N)));
    const c = sl[k];
    c[0] = Math.min(c[0], pos[i + 2]); c[1] = Math.max(c[1], pos[i + 2]);
    c[2] = Math.min(c[2], pos[i + 1]); c[3] = Math.max(c[3], pos[i + 1]);
  }
  return sl.map((c) => (c[1] >= c[0] ? { w: c[1] - c[0], mz: (c[0] + c[1]) / 2, my: (c[2] + c[3]) / 2, t: c[3] - c[2] } : null));
}

/**
 * Which end of +X is the head? Returns +1 (head at +X), -1, or 0 (can't tell).
 * Blades: the handle end is the one whose 8-25% band is narrowest (a grip is
 * thinner than the blade at the same distance from its end). Heads (axe,
 * hammer, mace, polearm, spear, staff): the head end carries more silhouette.
 */
function headSign(pos, blade) {
  const N = 40, pr = profile(pos, N);
  const band = (from, to) => pr.slice(from, to).filter(Boolean);
  if (blade) {
    // A grip is roughly round (width ≈ thickness); a blade stays flat right to its point.
    const roundish = (arr) => arr.filter((c) => c.w < c.t * 1.7).length;
    const lo = roundish(band(1, 10)), hi = roundish(band(N - 10, N - 1));
    if (lo >= hi + 2) return 1;
    if (hi >= lo + 2) return -1;
    return 0;
  }
  const area = (arr) => arr.reduce((s, c) => s + c.w * Math.max(c.t, 1e-6), 0);
  const a = area(band(0, 10)), b = area(band(N - 10, N));
  if (b > a * 1.3) return 1;
  if (a > b * 1.3) return -1;
  return 0;
}

/** Shaft centre (z, y) from the handle band right above the butt. */
function shaftCentre(pos) {
  const pr = profile(pos, 40).slice(2, 9).filter(Boolean);
  if (!pr.length) return null;
  pr.sort((p, q) => p.w - q.w);
  const c = pr[Math.floor(pr.length / 2)];
  return { z: c.mz, y: c.my };
}

/** Re-orient + size. Returns { pos, nor, uv, report } in container space. */
function fit(mesh, fam, frame, detectBlades = false) {
  let { pos, nor } = mesh;
  const e0 = ext3(pos);
  let L, s;
  if (frame === "zgrip") { L = e0.size.indexOf(Math.max(...e0.size)); s = Math.abs(e0.mx[L]) >= Math.abs(e0.mn[L]) ? 1 : -1; }
  else { L = 1; s = 1; }
  const others = [0, 1, 2].filter((k) => k !== L);
  let axis, sign;
  if (fam.shield) {
    // thin → X (front face out, assumed −src thin side), long/height → Y, width → Z
    const [a, b] = others;
    const T = e0.size[a] <= e0.size[b] ? a : b, W = T === a ? b : a;
    const H = frame === "zgrip" ? L : 1;
    axis = [T, H, W === H ? L : W]; sign = [-1, 1, 1];
    if (det(axis, sign) < 0) sign[2] = -1;
  } else {
    const [a, b] = others;
    const T = e0.size[a] <= e0.size[b] ? a : b, M = T === a ? b : a;
    axis = [L, T, M]; sign = [s, 1, 1];
    if (det(axis, sign) < 0) sign[2] = -1;
  }
  pos = permute(pos, axis, sign); nor = permute(nor, axis, sign);
  const spin = (ax) => { // 180° about one axis: negate the other two (a rotation, never a mirror)
    const [p, q] = [0, 1, 2].filter((k) => k !== ax);
    for (const a of [pos, nor]) for (let i = 0; i < a.length; i += 3) { a[i + p] = -a[i + p]; a[i + q] = -a[i + q]; }
  };
  // Measured on the kit's own shields (human.glb WK_Shield_A-D): the boss faces +X and a
  // kite shield's point is at +Y. Source packs author them point-down with the straps on
  // the side that lands at +X, so turn them half a turn about Z.
  if (fam.shield) spin(2);
  // Kit bow (WK_weapon_Bow): limb tips sit at +Z of the grip.
  if (fam.symmetric) {
    const e = ext3(pos); let ends = 0, ne = 0, mid = 0, nm = 0;
    for (let i = 0; i < pos.length; i += 3) {
      const f = (pos[i] - e.mn[0]) / (e.size[0] || 1);
      if (f < 0.15 || f > 0.85) { ends += pos[i + 2]; ne++; } else if (f > 0.4 && f < 0.6) { mid += pos[i + 2]; nm++; }
    }
    if (ne && nm && ends / ne < mid / nm) spin(0);
  }
  let headDecision = "frame";
  // Craftpix / Fantasy Armory packs are authored handle-down and that frame is trusted,
  // except the elf, orc and medieval sets whose swords ship tip-down. Kickin It's grip
  // origin doesn't tell which way the head points, so it is always measured.
  const blade = fam.grip === "guard";
  if (!fam.shield && !fam.symmetric && (frame === "zgrip" || (detectBlades && blade))) {
    const hs = headSign(pos, blade);
    if (hs !== 0) headDecision = hs > 0 ? "detected+X" : "detected-X(flipped)";
    if (hs < 0) for (const a of [pos, nor]) for (let i = 0; i < a.length; i += 3) { a[i] = -a[i]; a[i + 2] = -a[i + 2]; }
  }

  if (fam.headNegZ) {
    const e = ext3(pos), cut = e.mx[0] - e.size[0] * 0.25, sc = shaftCentre(pos), midZ = sc ? sc.z : (e.mn[2] + e.mx[2]) / 2;
    let sum = 0, n = 0;
    for (let i = 0; i < pos.length; i += 3) if (pos[i] > cut) { sum += pos[i + 2] - midZ; n++; }
    if (n && sum / n > 0) for (const a of [pos, nor]) for (let i = 0; i < a.length; i += 3) { a[i + 1] = -a[i + 1]; a[i + 2] = -a[i + 2]; }
  }

  const e1 = ext3(pos);
  const srcLen = fam.shield ? e1.size[1] : e1.size[0];
  const length = Math.min(fam.max, Math.max(fam.min, fam.builtin * (srcLen / fam.ref)));
  const k = length / srcLen;
  for (let i = 0; i < pos.length; i++) pos[i] *= k;

  const e2 = ext3(pos);
  let tx, ty, tz, gripFrac = null;
  if (fam.shield) { tx = -e2.mn[0]; ty = -(e2.mn[1] + e2.mx[1]) / 2; tz = -(e2.mn[2] + e2.mx[2]) / 2; }
  else {
    // Butt to x = 0, cross-section centred on the shaft (not the bbox, which a head skews).
    for (let i = 0; i < pos.length; i += 3) pos[i] -= e2.mn[0];
    const sc = shaftCentre(pos);
    const centred = fam.grip === 0.5 || fam.grip === "guard";
    ty = -(centred || !sc ? (e2.mn[1] + e2.mx[1]) / 2 : sc.y);
    tz = -(centred || !sc ? (e2.mn[2] + e2.mx[2]) / 2 : sc.z);
    if (fam.grip === "guard") { const g = shaftCentre(pos); if (g) { ty = -g.y; tz = -g.z; } }
    gripFrac = fam.grip === "guard" ? guardGrip(pos, e2.size[0], fam.fallbackGrip) : fam.grip;
    tx = -gripFrac * e2.size[0];
    // Kit bow (WK_weapon_Bow): grip/belly just behind the hand at z ≈ -0.023, limbs and string toward +Z.
    if (fam.symmetric) tz = -0.023 * (length / fam.builtin) - e2.mn[2];
  }
  for (let i = 0; i < pos.length; i += 3) { pos[i] += tx; pos[i + 1] += ty; pos[i + 2] += tz; }
  const e3 = ext3(pos);
  return {
    pos, nor, uv: mesh.uv, length,
    report: { head: headDecision, srcSize: e0.size.map((v) => +v.toFixed(2)), length: +length.toFixed(3), grip: gripFrac == null ? null : +gripFrac.toFixed(2), bbox: { min: e3.mn.map((v) => +v.toFixed(3)), max: e3.mx.map((v) => +v.toFixed(3)) } },
  };
}

/** Minimal GLB writer: one mesh, one primitive, base colour from the pack atlas. */
function weld(m) {
  // Merge identical corners (same position, normal, uv) into an indexed mesh.
  const map = new Map(), P = [], N = [], U = [], idx = [];
  const n = m.pos.length / 3;
  for (let i = 0; i < n; i++) {
    const key = [m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2], m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2], m.uv[i * 2], m.uv[i * 2 + 1]].map((v) => Math.round(v * 1e5)).join(",");
    let k = map.get(key);
    if (k === undefined) {
      k = P.length / 3; map.set(key, k);
      P.push(m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2]); N.push(m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2]); U.push(m.uv[i * 2], m.uv[i * 2 + 1]);
    }
    idx.push(k);
  }
  const big = P.length / 3 > 65535;
  return { pos: new Float32Array(P), nor: new Float32Array(N), uv: new Float32Array(U), index: big ? new Uint32Array(idx) : new Uint16Array(idx), big };
}

function writeGlb(path, m0, texUri, name) {
  const m = weld(m0);
  const { pos, nor, uv: uvA } = m;
  for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  const uv = new Float32Array(uvA.length);
  for (let i = 0; i < uvA.length; i += 2) { uv[i] = uvA[i]; uv[i + 1] = 1 - uvA[i + 1]; }
  const pad = (n) => (n + 3) & ~3;
  const parts = [Buffer.from(pos.buffer), Buffer.from(nor.buffer), Buffer.from(uv.buffer), Buffer.from(m.index.buffer)];
  const views = [], chunks = []; let off = 0;
  for (const p of parts) { views.push({ buffer: 0, byteOffset: off, byteLength: p.length }); chunks.push(p, Buffer.alloc(pad(p.length) - p.length)); off += pad(p.length); }
  for (let i = 0; i < 3; i++) views[i].target = 34962;
  views[3].target = 34963;
  const bin = Buffer.concat(chunks), e = ext3(pos), count = pos.length / 3;
  const mat = texUri
    ? { name: `${name}_mat`, pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: 1 } }
    : { name: `${name}_mat`, pbrMetallicRoughness: { baseColorFactor: [0.6, 0.6, 0.62, 1], metallicFactor: 0, roughnessFactor: 1 } };
  const json = {
    asset: { version: "2.0", generator: "grudge convert-hand-weapons" },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name, mesh: 0 }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [mat],
    // One shared atlas per pack, next to the GLBs (relative URI), instead of a copy in every file.
    ...(texUri ? { textures: [{ source: 0, sampler: 0 }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], images: [{ uri: texUri, mimeType: "image/png" }] } : {}),
    accessors: [
      { bufferView: 0, componentType: 5126, count, type: "VEC3", min: e.mn, max: e.mx },
      { bufferView: 1, componentType: 5126, count, type: "VEC3" },
      { bufferView: 2, componentType: 5126, count, type: "VEC2" },
      { bufferView: 3, componentType: m.big ? 5125 : 5123, count: m.index.length, type: "SCALAR" },
    ],
    bufferViews: views, buffers: [{ byteLength: bin.length }],
  };
  let js = Buffer.from(JSON.stringify(json));
  js = Buffer.concat([js, Buffer.alloc(pad(js.length) - js.length, 0x20)]);
  const header = Buffer.alloc(12); header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([header, jh, js, bh, bin]));
}

// ── main ──────────────────────────────────────────────────────────────────────
const catalog = [], fails = [], dupes = [], skipped = [];
const sigs = new Map();
const files = walk(SRC).filter((f) => /\.fbx$/i.test(f)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const sheetRows = [];
for (const file of files) {
  const rel = relative(SRC, file).split("/");
  let packDir = rel[0] === "ext" ? rel[1] : rel[0];
  if (packDir === "weapons-t1-inbox") packDir = "weapons-t1-inbox";
  const cfg = PACKS[packDir] ?? { key: `craftpix_${packDir.replace(/-/g, "_")}`, frame: "yup", label: `Craftpix ${packDir}`, license: CRAFTPIX_LICENSE, tex: /\.png$/i };
  const raw = basename(file).replace(/\.fbx$/i, "");
  if (/rig/i.test(raw)) continue;
  const famName = familyOf(raw);
  if (!famName) { skipped.push(`${packDir}/${raw}`); continue; }
  const fam = FAMILY[famName];
  const clean = raw.replace(/^weapons for itch with image texture\.fbx_/i, "").replace(/^SFA_/, "").replace(/^_+/, "");
  let id = `${cfg.key}_${clean.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`.replace(/_+$/, "");
  for (let n = 2; catalog.some((w) => w.id === id); n++) id = id.replace(/_v\d+$/, "") + `_v${n}`;
  try {
    const mesh = loadMerged(file);
    if (!mesh) { fails.push(`${id}: no mesh`); continue; }
    const e = ext3(mesh.pos);
    if (Math.max(...e.size) < 10) { skipped.push(`${packDir}/${raw} (tiny)`); continue; }
    // geometry signature: same triangle count + same rounded extents = same model
    // scale-invariant: same triangle count + same extent proportions
    const mx = Math.max(...e.size);
    const sig = `${mesh.pos.length}|${e.size.map((v) => (v / mx).toFixed(2)).join(",")}`;
    if (sigs.has(sig)) { dupes.push(`${id} = ${sigs.get(sig)}`); continue; }
    if (packDir === "weapons-t1-inbox") { skipped.push(`${packDir}/${raw} (no texture, not in another pack)`); continue; }
    sigs.set(sig, id);
    const packRoot = rel[0] === "ext" ? join(SRC, "ext", packDir) : join(SRC, packDir);
    const tex = walk(packRoot).find((f) => cfg.tex.test(f) && /\.png$/i.test(f));
    const fitd = fit(mesh, fam, cfg.frame, /elf_weapon|orc_weapon|medieval_weapons/.test(cfg.key));
    const slot = GROUP[famName] === "weapon_l" ? "offhand" : famName === "shield" ? "offhand" : (TWO_HAND_AT[famName] === 0 || fitd.length >= TWO_HAND_AT[famName]) ? "twohand" : "mainhand";
    const glbRel = `${cfg.key}/${id}.glb`;
    if (tex && !existsSync(join(OUT, cfg.key, "atlas.png"))) { mkdirSync(join(OUT, cfg.key), { recursive: true }); copyFileSync(tex, join(OUT, cfg.key, "atlas.png")); }
    writeGlb(join(OUT, glbRel), fitd, tex ? "atlas.png" : null, id);
    catalog.push({ id, family: famName, pack: cfg.key, packLabel: cfg.label, license: cfg.license, name: clean, source: relative(SRC, file), glb: glbRel, attach: fam.hand, group: GROUP[famName] ?? "weapon_r", slot, triangles: fitd.pos.length / 9, textured: !!tex, ...fitd.report });
    if (SHEET) sheetRows.push({ id, family: famName, pos: Array.from(fitd.pos) });
  } catch (err) {
    fails.push(`${id}: ${err.message}`);
  }
}
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "weapons-catalog.json"), JSON.stringify({ generated: new Date().toISOString(), frame: "Toon RTS hand container: blade +X, flat Y, grip at origin, axe heads -Z; shields face +X", count: catalog.length, weapons: catalog, duplicatesSkipped: dupes, notWeapons: skipped, failed: fails }, null, 1));
if (SHEET) { mkdirSync(SHEET, { recursive: true }); writeFileSync(join(SHEET, "sheet.json"), JSON.stringify(sheetRows)); }
const byFam = catalog.reduce((a, w) => ((a[w.family] = (a[w.family] || 0) + 1), a), {});
const byPack = catalog.reduce((a, w) => ((a[w.pack] = (a[w.pack] || 0) + 1), a), {});
console.log(`converted ${catalog.length}`, byFam, byPack, `dupes ${dupes.length}, skipped ${skipped.length}, failed ${fails.length}`, fails.slice(0, 5));
