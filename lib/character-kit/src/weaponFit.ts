// ── Runtime weapon fit: any weapon GLB → Toon RTS hand-container space ───────
//
// The pack weapons (handWeaponCatalog) are fitted offline. Grudge Warlords items
// from master-weapons.json carry their own modelUrl, authored every which way
// (Y-up with the grip at the origin, X-long Toon FBX exports, tip-down blades).
// This measures the mesh and returns the transform that puts it in the same
// frame as the kit's own weapons (measured on human.glb):
//   blade/head +X, flat axis Y, grip at the origin; axe heads -Z; bow tips +Z;
//   staffs/bows gripped mid-shaft; shields: boss +X, kite point +Y, back at x=0.

import * as THREE from "three";

export type FitFamily =
  | "sword" | "dagger" | "axe" | "hammer" | "mace" | "polearm" | "spear"
  | "staff" | "crossbow" | "bow" | "gun" | "shield" | "tome";

interface FamilyRule {
  builtin: number; // container length of the kit's own weapon of this kind
  min: number;
  max: number;
  grip: number | "guard"; // fraction from the butt, or "just under the crossguard"
  headNegZ?: boolean;
  symmetric?: boolean;
  shield?: boolean;
}

export const FIT_RULES: Record<FitFamily, FamilyRule> = {
  sword: { builtin: 0.44, min: 0.34, max: 0.7, grip: "guard" },
  dagger: { builtin: 0.26, min: 0.18, max: 0.34, grip: "guard" },
  axe: { builtin: 0.4, min: 0.3, max: 0.72, grip: 0.33, headNegZ: true },
  hammer: { builtin: 0.36, min: 0.28, max: 0.66, grip: 0.32 },
  mace: { builtin: 0.36, min: 0.28, max: 0.6, grip: 0.32 },
  polearm: { builtin: 0.8, min: 0.65, max: 0.98, grip: 0.4, headNegZ: true },
  spear: { builtin: 0.78, min: 0.62, max: 0.98, grip: 0.4 },
  staff: { builtin: 0.74, min: 0.62, max: 0.95, grip: 0.5 },
  crossbow: { builtin: 0.45, min: 0.38, max: 0.56, grip: 0.35 },
  gun: { builtin: 0.42, min: 0.3, max: 0.6, grip: 0.3 },
  bow: { builtin: 0.6, min: 0.45, max: 0.8, grip: 0.5, symmetric: true },
  shield: { builtin: 0.4, min: 0.3, max: 0.52, grip: 0, shield: true },
  tome: { builtin: 0.2, min: 0.14, max: 0.26, grip: 0.5, symmetric: true },
};

/** Grudge Warlords master-weapons `category` → fit family. */
export function familyForWarlordsCategory(category: string, subCategory?: string): FitFamily | null {
  const c = category.toLowerCase();
  if (c.includes("stave") || c === "staves") return "staff";
  if (c.startsWith("greatsword")) return "sword";
  if (c.startsWith("sword")) return "sword";
  if (c.startsWith("dagger")) return "dagger";
  if (c.startsWith("greataxe")) return "polearm";
  if (c.startsWith("axe")) return "axe";
  if (c.startsWith("hammers2h")) return "hammer";
  if (c.startsWith("hammer") || c === "tools") return "hammer";
  if (c.startsWith("spear")) return subCategory === "2h" ? "polearm" : "spear";
  if (c.startsWith("crossbow")) return "crossbow";
  if (c.startsWith("bow")) return "bow";
  if (c.startsWith("gun")) return "gun";
  if (c.startsWith("shield")) return "shield";
  if (c.includes("tome")) return "tome";
  return null;
}

/** Which container a fitted family goes in (matches the kit's own weapons). */
export function containerForFamily(f: FitFamily): "R_hand_container" | "L_hand_container" | "L_shield_container" {
  if (f === "shield") return "L_shield_container";
  if (f === "staff" || f === "bow" || f === "tome") return "L_hand_container";
  return "R_hand_container";
}

type V3 = [number, number, number];

function collect(root: THREE.Object3D): V3[] {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const out: V3[] = [];
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry?.attributes?.position) return;
    m.multiplyMatrices(inv, mesh.matrixWorld);
    const p = mesh.geometry.attributes.position;
    const step = Math.max(1, Math.floor(p.count / 6000)); // cap work on heavy meshes
    for (let i = 0; i < p.count; i += step) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      out.push([v.x, v.y, v.z]);
    }
  });
  return out;
}

const ext = (pts: V3[]) => {
  const mn: V3 = [Infinity, Infinity, Infinity], mx: V3 = [-Infinity, -Infinity, -Infinity];
  for (const p of pts) for (let k = 0; k < 3; k++) { if (p[k] < mn[k]) mn[k] = p[k]; if (p[k] > mx[k]) mx[k] = p[k]; }
  return { mn, mx, size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]] as V3 };
};

/** Per-slice cross-section along X: width (Z), thickness (Y), centre. */
function profile(pts: V3[], n = 40) {
  const e = ext(pts);
  const s = Array.from({ length: n }, () => [Infinity, -Infinity, Infinity, -Infinity]);
  for (const p of pts) {
    const k = Math.min(n - 1, Math.max(0, Math.floor(((p[0] - e.mn[0]) / (e.size[0] || 1)) * n)));
    const c = s[k];
    c[0] = Math.min(c[0], p[2]); c[1] = Math.max(c[1], p[2]); c[2] = Math.min(c[2], p[1]); c[3] = Math.max(c[3], p[1]);
  }
  return s.map((c) => (c[1] >= c[0] ? { w: c[1] - c[0], t: c[3] - c[2], mz: (c[0] + c[1]) / 2, my: (c[2] + c[3]) / 2 } : null));
}

function headSign(pts: V3[], blade: boolean): number {
  const n = 40, pr = profile(pts, n);
  const band = (a: number, b: number) => pr.slice(a, b).filter(Boolean) as NonNullable<(typeof pr)[number]>[];
  if (blade) {
    const round = (arr: ReturnType<typeof band>) => arr.filter((c) => c.w < c.t * 1.7).length;
    const lo = round(band(1, 10)), hi = round(band(n - 10, n - 1));
    if (lo >= hi + 2) return 1;
    if (hi >= lo + 2) return -1;
    return 0;
  }
  const area = (arr: ReturnType<typeof band>) => arr.reduce((s, c) => s + c.w * Math.max(c.t, 1e-6), 0);
  const a = area(band(0, 10)), b = area(band(n - 10, n));
  if (b > a * 1.3) return 1;
  if (a > b * 1.3) return -1;
  return 0;
}

function shaftCentre(pts: V3[]) {
  const pr = (profile(pts, 40).slice(2, 9).filter(Boolean) as { w: number; mz: number; my: number }[]).sort((p, q) => p.w - q.w);
  return pr.length ? pr[Math.floor(pr.length / 2)] : null;
}

function guardGrip(pts: V3[], fallback: number): number {
  const pr = profile(pts, 40), w = pr.map((c) => (c ? c.w : 0));
  const early = w.slice(1, 14).filter((x) => x > 0);
  if (!early.length) return fallback;
  const handle = Math.min(...early);
  for (let s = 2; s < 18; s++) if (w[s] > handle * 2.2) return Math.max(0.08, (s / 40) * 0.88);
  return fallback;
}


/** Eigenvectors of a symmetric 3×3 (Jacobi), columns sorted by eigenvalue, largest first. */
function principalAxes(pts: V3[]): number[][] {
  const n = pts.length, c = [0, 0, 0];
  for (const p of pts) { c[0] += p[0] / n; c[1] += p[1] / n; c[2] += p[2] / n; }
  const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) A[i][j] += ((p[i] - c[i]) * (p[j] - c[j])) / n;
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) off += A[p][q] * A[p][q];
    if (off < 1e-14) break;
    for (let p = 0; p < 2; p++) for (let q = p + 1; q < 3; q++) {
      if (Math.abs(A[p][q]) < 1e-12) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const cs = 1 / Math.sqrt(t * t + 1), sn = t * cs;
      for (let k = 0; k < 3; k++) { const akp = A[k][p], akq = A[k][q]; A[k][p] = cs * akp - sn * akq; A[k][q] = sn * akp + cs * akq; }
      for (let k = 0; k < 3; k++) { const apk = A[p][k], aqk = A[q][k]; A[p][k] = cs * apk - sn * aqk; A[q][k] = sn * apk + cs * aqk; }
      for (let k = 0; k < 3; k++) { const vkp = V[k][p], vkq = V[k][q]; V[k][p] = cs * vkp - sn * vkq; V[k][q] = sn * vkp + cs * vkq; }
    }
  }
  const order = [0, 1, 2].sort((a, b) => A[b][b] - A[a][a]);
  return order.map((i) => [V[0][i], V[1][i], V[2][i]]);
}

/**
 * Some packs model a weapon at an angle (glitch-weapons copper set lies at 45°).
 * If the main axis is more than ~12° off every coordinate axis, rotate the
 * principal axes onto X/Y/Z first; otherwise keep the authored axes exactly.
 */
function deskew(pts: V3[]): THREE.Matrix4 | null {
  const ax = principalAxes(pts);
  const main = ax[0];
  if (Math.max(...main.map(Math.abs)) > Math.cos((12 * Math.PI) / 180)) return null;
  const e1 = new THREE.Vector3(...main).normalize();
  const e2 = new THREE.Vector3(...ax[1]).normalize();
  const e3 = new THREE.Vector3().crossVectors(e1, e2).normalize();
  e2.crossVectors(e3, e1).normalize();
  // rows = principal axes → maps them onto X, Y, Z (a proper rotation by construction)
  return new THREE.Matrix4().set(e1.x, e1.y, e1.z, 0, e2.x, e2.y, e2.z, 0, e3.x, e3.y, e3.z, 0, 0, 0, 0, 1);
}

export interface FitResult {
  /** Apply to a wrapper Group placed under the container (child = original model). */
  matrix: THREE.Matrix4;
  length: number;
  head: "detected" | "origin-side" | "frame";
}

/**
 * Measure `model` (in its own space) and return the matrix that maps it into
 * hand-container space for `family`. Pure: does not modify the model.
 */
export function fitWeapon(model: THREE.Object3D, family: FitFamily): FitResult {
  const rule = FIT_RULES[family];
  let raw = collect(model);
  if (!raw.length) return { matrix: new THREE.Matrix4(), length: 0, head: "frame" };
  const pre = deskew(raw);
  if (pre) {
    const v = new THREE.Vector3();
    raw = raw.map((p) => { v.set(p[0], p[1], p[2]).applyMatrix4(pre); return [v.x, v.y, v.z] as V3; });
  }
  const e0 = ext(raw);
  const L = e0.size.indexOf(Math.max(...e0.size));
  const others = [0, 1, 2].filter((k) => k !== L);
  const [a, b] = others;
  const T = e0.size[a] <= e0.size[b] ? a : b;
  const M = T === a ? b : a;

  // Rotation as a signed axis permutation: new axis k reads old axis perm[k] * sign[k].
  let perm: number[], sign: number[];
  if (rule.shield) { perm = [T, L, M]; sign = [1, 1, 1]; }
  else { perm = [L, T, M]; sign = [Math.abs(e0.mx[L]) >= Math.abs(e0.mn[L]) ? 1 : -1, 1, 1]; }
  const det = () => {
    const R = [0, 1, 2].map((r) => [0, 1, 2].map((c) => (perm[r] === c ? sign[r] : 0)));
    return R[0][0] * (R[1][1] * R[2][2] - R[1][2] * R[2][1]) - R[0][1] * (R[1][0] * R[2][2] - R[1][2] * R[2][0]) + R[0][2] * (R[1][0] * R[2][1] - R[1][1] * R[2][0]);
  };
  if (det() < 0) sign[2] = -sign[2];
  const apply = (pts: V3[]) => pts.map((p) => [p[perm[0]] * sign[0], p[perm[1]] * sign[1], p[perm[2]] * sign[2]] as V3);
  let pts = apply(raw);
  const spin = (ax: number) => { // 180° about one axis (rotation, never a mirror)
    const [p, q] = [0, 1, 2].filter((k) => k !== ax);
    sign[p] = -sign[p]; sign[q] = -sign[q];
    pts = apply(raw);
  };

  let head: FitResult["head"] = "origin-side";
  if (rule.shield) {
    // Boss toward +X: the face bulges, so more points sit on the far side of the mid-plane.
    const e = ext(pts), mid = (e.mn[0] + e.mx[0]) / 2;
    let front = 0; for (const p of pts) front += p[0] > mid ? 1 : -1;
    if (front < 0) spin(1);
    // Kite point toward +Y: the narrower end.
    const e2 = ext(pts), h = e2.size[1];
    const wAt = (lo: number, hi: number) => { let mn = Infinity, mx = -Infinity; for (const p of pts) { const f = (p[1] - e2.mn[1]) / h; if (f >= lo && f <= hi) { mn = Math.min(mn, p[2]); mx = Math.max(mx, p[2]); } } return mx - mn; };
    if (wAt(0, 0.12) < wAt(0.88, 1) * 0.7) spin(0);
    head = "detected";
  } else if (!rule.symmetric) {
    const hs = headSign(pts, rule.grip === "guard");
    if (hs < 0) spin(1);
    if (hs !== 0) head = "detected";
  } else if (family === "bow") {
    const e = ext(pts); let ends = 0, ne = 0, mid = 0, nm = 0;
    for (const p of pts) { const f = (p[0] - e.mn[0]) / (e.size[0] || 1); if (f < 0.15 || f > 0.85) { ends += p[2]; ne++; } else if (f > 0.4 && f < 0.6) { mid += p[2]; nm++; } }
    if (ne && nm && ends / ne < mid / nm) spin(0);
    head = "detected";
  }
  if (rule.headNegZ) {
    const e = ext(pts), cut = e.mx[0] - e.size[0] * 0.25, sc = shaftCentre(pts), midZ = sc ? sc.mz : (e.mn[2] + e.mx[2]) / 2;
    let s = 0, n = 0; for (const p of pts) if (p[0] > cut) { s += p[2] - midZ; n++; }
    if (n && s / n > 0) spin(0);
  }

  const e1 = ext(pts);
  const srcLen = rule.shield ? e1.size[1] : e1.size[0];
  const sizeHint = family === "tome" ? Math.max(...e1.size) : srcLen;
  // Source units vary per pack, so size purely to the family: clamp around the built-in.
  const length = Math.min(rule.max, Math.max(rule.min, rule.builtin));
  const k = length / (sizeHint || 1);
  const scaled = pts.map((p) => [p[0] * k, p[1] * k, p[2] * k] as V3);
  const e2 = ext(scaled);
  let t: V3;
  if (rule.shield) t = [-e2.mn[0], -(e2.mn[1] + e2.mx[1]) / 2, -(e2.mn[2] + e2.mx[2]) / 2];
  else {
    const shifted = scaled.map((p) => [p[0] - e2.mn[0], p[1], p[2]] as V3);
    const sc = shaftCentre(shifted);
    const centred = rule.grip === 0.5 || rule.grip === "guard" || !sc;
    const ty = -(centred ? (e2.mn[1] + e2.mx[1]) / 2 : sc!.my);
    const tz = -(centred ? (e2.mn[2] + e2.mx[2]) / 2 : sc!.mz);
    const g = rule.grip === "guard" ? guardGrip(shifted, 0.25) : rule.grip;
    const gc = rule.grip === "guard" ? shaftCentre(shifted) : null;
    t = [-e2.mn[0] - g * e2.size[0], gc ? -gc.my : ty, gc ? -gc.mz : tz];
    // Kit bow: the grip (belly) sits just behind the hand at z ≈ -0.023, limbs and string toward +Z.
    if (family === "bow") t[2] = -0.023 * (length / rule.builtin) - e2.mn[2];
  }

  const R = new THREE.Matrix4().set(
    perm[0] === 0 ? sign[0] : 0, perm[0] === 1 ? sign[0] : 0, perm[0] === 2 ? sign[0] : 0, 0,
    perm[1] === 0 ? sign[1] : 0, perm[1] === 1 ? sign[1] : 0, perm[1] === 2 ? sign[1] : 0, 0,
    perm[2] === 0 ? sign[2] : 0, perm[2] === 1 ? sign[2] : 0, perm[2] === 2 ? sign[2] : 0, 0,
    0, 0, 0, 1,
  );
  const matrix = new THREE.Matrix4().makeTranslation(t[0], t[1], t[2]).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(R);
  if (pre) matrix.multiply(pre);
  return { matrix, length, head };
}

/** Wrap a model so it sits correctly when added under the family's container. */
export function wrapFitted(model: THREE.Object3D, family: FitFamily): THREE.Group {
  // Measure through a neutral holder so the model's own root transform is included.
  const holder = new THREE.Group();
  holder.add(model);
  const fit = fitWeapon(holder, family);
  const g = new THREE.Group();
  g.name = `fitted:${family}`;
  g.matrixAutoUpdate = false;
  g.matrix.copy(fit.matrix);
  g.userData.fit = { family, length: fit.length, head: fit.head };
  g.add(holder);
  return g;
}
