import * as THREE from "three";
import { smoothNormalsAcrossSeams } from "./meshSmoothing";

/**
 * Round low-poly *bare* limb meshes (e.g. `*_arms_A`) so the forearm reads as a
 * smooth tube instead of a 4-sided block.
 *
 * The Toon_RTS bare arm is ~44 triangles with a roughly square cross-section.
 * Welding normals ({@link smoothNormalsAcrossSeams}) fixes the *shading* but the
 * coarse *silhouette* still looks blocky. The only real fix is to add geometry,
 * which for a SkinnedMesh must be done carefully:
 *
 * 1. **Linear subdivision** (each triangle → 4) carries every per-corner
 *    attribute by averaging the two edge endpoints — so UV/normal seams are
 *    preserved (no texture distortion) and edge-midpoint skin weights are a
 *    proper blend of the two parent vertices' bone influences.
 * 2. **Taubin smoothing** of *positions only* then rounds the silhouette without
 *    the shrinkage of plain Laplacian smoothing. Vertices on the mesh's open
 *    boundary rings (the wrist + shoulder rims) are **pinned**, so the arm still
 *    meets the hand/body exactly — no gaps.
 *
 * Skin weights move with their vertex but bone *bindings* are untouched, so the
 * animation + ragdoll systems are unaffected (only the rest shape is refined).
 */
export function subdivideAndRoundLimb(
  geometry: THREE.BufferGeometry,
  opts: {
    levels?: number;
    taubinIters?: number;
    endMargin?: number;
    elbowExtend?: number;
    elbowFatten?: number;
    forearmBones?: Set<number>;
    handBones?: Set<number>;
  } = {},
): THREE.BufferGeometry {
  const levels = opts.levels ?? 2;
  // More Taubin passes + a smaller pinned end-margin round the forearm closer to
  // a tube (less of the original square cross-section + boxy elbow survives).
  const taubinIters = opts.taubinIters ?? 5;
  const endMargin = opts.endMargin ?? 0.1;
  const elbowExtend = opts.elbowExtend ?? 0.12;
  const elbowFatten = opts.elbowFatten ?? 1.06;

  let posAttr = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  let skinIdxAttr = geometry.getAttribute("skinIndex") as THREE.BufferAttribute | undefined;
  let skinWtAttr = geometry.getAttribute("skinWeight") as THREE.BufferAttribute | undefined;
  if (!posAttr || !skinIdxAttr || !skinWtAttr) return geometry; // only skinned limbs
  if (geometry.index) {
    geometry = geometry.toNonIndexed(); // operate on a triangle soup
    posAttr = geometry.getAttribute("position") as THREE.BufferAttribute;
    skinIdxAttr = geometry.getAttribute("skinIndex") as THREE.BufferAttribute;
    skinWtAttr = geometry.getAttribute("skinWeight") as THREE.BufferAttribute;
  }

  const normAttr = geometry.getAttribute("normal") as THREE.BufferAttribute | undefined;
  const uvAttr = geometry.getAttribute("uv") as THREE.BufferAttribute | undefined;

  type Vert = {
    p: [number, number, number];
    n: [number, number, number] | null;
    uv: [number, number] | null;
    si: [number, number, number, number];
    sw: [number, number, number, number];
  };

  const read = (i: number): Vert => ({
    p: [posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i)],
    n: normAttr ? [normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i)] : null,
    uv: uvAttr ? [uvAttr.getX(i), uvAttr.getY(i)] : null,
    si: [
      (skinIdxAttr as THREE.BufferAttribute).getX(i),
      (skinIdxAttr as THREE.BufferAttribute).getY(i),
      (skinIdxAttr as THREE.BufferAttribute).getZ(i),
      (skinIdxAttr as THREE.BufferAttribute).getW(i),
    ],
    sw: [
      (skinWtAttr as THREE.BufferAttribute).getX(i),
      (skinWtAttr as THREE.BufferAttribute).getY(i),
      (skinWtAttr as THREE.BufferAttribute).getZ(i),
      (skinWtAttr as THREE.BufferAttribute).getW(i),
    ],
  });

  // Blend the bone influences of two parent verts into a 4-bone set.
  const blendSkin = (a: Vert, b: Vert): { si: Vert["si"]; sw: Vert["sw"] } => {
    const m = new Map<number, number>();
    for (let k = 0; k < 4; k++) if (a.sw[k] > 0) m.set(a.si[k], (m.get(a.si[k]) ?? 0) + a.sw[k] * 0.5);
    for (let k = 0; k < 4; k++) if (b.sw[k] > 0) m.set(b.si[k], (m.get(b.si[k]) ?? 0) + b.sw[k] * 0.5);
    const top = [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4);
    const sum = top.reduce((s, e) => s + e[1], 0) || 1;
    const si: Vert["si"] = [0, 0, 0, 0];
    const sw: Vert["sw"] = [0, 0, 0, 0];
    top.forEach(([idx, w], n) => {
      si[n] = idx;
      sw[n] = w / sum;
    });
    return { si, sw };
  };

  const mid = (a: Vert, b: Vert): Vert => {
    const { si, sw } = blendSkin(a, b);
    let n: Vert["n"] = null;
    if (a.n && b.n) {
      const x = a.n[0] + b.n[0], y = a.n[1] + b.n[1], z = a.n[2] + b.n[2];
      const len = Math.hypot(x, y, z) || 1;
      n = [x / len, y / len, z / len];
    }
    return {
      p: [(a.p[0] + b.p[0]) / 2, (a.p[1] + b.p[1]) / 2, (a.p[2] + b.p[2]) / 2],
      n,
      uv: a.uv && b.uv ? [(a.uv[0] + b.uv[0]) / 2, (a.uv[1] + b.uv[1]) / 2] : null,
      si,
      sw,
    };
  };

  // Load the soup as a flat list of triangles (groups of 3 verts).
  let verts: Vert[] = [];
  for (let i = 0; i < posAttr.count; i++) verts.push(read(i));

  // 1) Linear subdivision: each triangle → 4.
  for (let lvl = 0; lvl < levels; lvl++) {
    const next: Vert[] = [];
    for (let t = 0; t < verts.length; t += 3) {
      const a = verts[t], b = verts[t + 1], c = verts[t + 2];
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    verts = next;
  }

  // 2) Taubin position smoothing over welded topology, pinning the boundary,
  //    then extend/fatten the elbow cap so it overlaps the upper-arm sleeve.
  smoothPositions(verts, taubinIters, {
    endMargin,
    elbowExtend,
    elbowFatten,
    forearmBones: opts.forearmBones,
    handBones: opts.handBones,
  });

  // Rebuild attributes (vertex count changed).
  const n = verts.length;
  const pos = new Float32Array(n * 3);
  const uv = uvAttr ? new Float32Array(n * 2) : null;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const v = verts[i];
    pos[i * 3] = v.p[0]; pos[i * 3 + 1] = v.p[1]; pos[i * 3 + 2] = v.p[2];
    if (uv && v.uv) { uv[i * 2] = v.uv[0]; uv[i * 2 + 1] = v.uv[1]; }
    for (let k = 0; k < 4; k++) { si[i * 4 + k] = v.si[k]; sw[i * 4 + k] = v.sw[k]; }
  }

  geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  if (uv) geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  geometry.deleteAttribute("normal");
  geometry.computeVertexNormals();
  smoothNormalsAcrossSeams(geometry); // weld shading across the new seams
  return geometry;
}

type Vec3 = [number, number, number];

function smoothPositions(
  verts: { p: Vec3; si?: number[]; sw?: number[] }[],
  iters: number,
  o: {
    endMargin?: number;
    elbowExtend?: number;
    elbowFatten?: number;
    forearmBones?: Set<number>;
    handBones?: Set<number>;
  } = {},
): void {
  if (verts.length === 0) return;
  const endMargin = o.endMargin ?? 0.15;
  const elbowExtend = o.elbowExtend ?? 0;
  const elbowFatten = o.elbowFatten ?? 1;

  // Quantize positions → unique-position ids, scaled to model size.
  let r = 0;
  for (const v of verts) r = Math.max(r, Math.hypot(v.p[0], v.p[1], v.p[2]));
  const tol = Math.max(r * 1e-4, 1e-6);
  const inv = 1 / tol;
  const key = (p: Vec3) => `${Math.round(p[0] * inv)}|${Math.round(p[1] * inv)}|${Math.round(p[2] * inv)}`;

  const uidOf = new Map<string, number>();
  const uidPos: Vec3[] = [];
  const vertUid: number[] = new Array(verts.length);
  for (let i = 0; i < verts.length; i++) {
    const k = key(verts[i].p);
    let uid = uidOf.get(k);
    if (uid === undefined) {
      uid = uidPos.length;
      uidOf.set(k, uid);
      uidPos.push([verts[i].p[0], verts[i].p[1], verts[i].p[2]]);
    }
    vertUid[i] = uid;
  }

  // Adjacency.
  const neighbors: Set<number>[] = uidPos.map(() => new Set<number>());
  for (let t = 0; t < verts.length; t += 3) {
    const u = [vertUid[t], vertUid[t + 1], vertUid[t + 2]];
    for (let e = 0; e < 3; e++) {
      const a = u[e], b = u[(e + 1) % 3];
      if (a === b) continue;
      neighbors[a].add(b);
      neighbors[b].add(a);
    }
  }

  // Connected components (each bare-arms mesh is TWO closed, watertight blobs —
  // left + right arm — so there are no open boundary edges to pin. Instead we
  // treat each arm as a tube: find its long axis and pin the two end caps.)
  const parent = uidPos.map((_, i) => i);
  const find = (x: number): number => {
    while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; }
    return x;
  };
  for (let uid = 0; uid < uidPos.length; uid++) {
    for (const j of neighbors[uid]) {
      const ra = find(uid), rb = find(j);
      if (ra !== rb) parent[ra] = rb;
    }
  }
  const comps = new Map<number, number[]>();
  for (let uid = 0; uid < uidPos.length; uid++) {
    const r = find(uid);
    (comps.get(r) ?? comps.set(r, []).get(r)!).push(uid);
  }

  // Per-uid: which world axis is this arm's long axis, and whether the uid sits
  // in an end-cap region (pinned, so the wrist/shoulder never pulls away from
  // the hand/body or changes length).
  // The long axis is the dominant eigenvector of each component's covariance
  // (PCA), NOT the longest bbox axis. The forearm runs at a diagonal (it tapers
  // forearm→hand) and the bbox is near-cubical, so snapping to X/Y/Z could pick
  // the wrong axis and let an end slide off the body. PCA gives the true,
  // continuous direction and auto-handles the mirrored left/right arms.
  const axisDir = new Float32Array(uidPos.length * 3); // per-uid unit long axis
  const pinned = new Uint8Array(uidPos.length);

  // Per-uid forearm/hand bone weight, used to tell the elbow cap (Forearm-bone
  // dominated) from the wrist/hand cap so the gap-closer only grows the elbow.
  const uidForearmW = new Float32Array(uidPos.length);
  const uidHandW = new Float32Array(uidPos.length);
  if (o.forearmBones || o.handBones) {
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i];
      if (!v.si || !v.sw) continue;
      const uid = vertUid[i];
      for (let k = 0; k < 4; k++) {
        if (o.forearmBones?.has(v.si[k])) uidForearmW[uid] += v.sw[k];
        if (o.handBones?.has(v.si[k])) uidHandW[uid] += v.sw[k];
      }
    }
  }

  // Captured per component so the elbow cap can be extended AFTER Taubin runs.
  const compData: {
    ids: number[];
    c: Vec3;
    axis: Vec3;
    span: number;
    elbowSign: number; // +1 = elbow at tMax end, −1 = at tMin end, 0 = unknown
    elbowCut: number;  // |t| beyond which a uid is in the elbow cap region
  }[] = [];

  for (const ids of comps.values()) {
    const c: Vec3 = [0, 0, 0];
    for (const uid of ids) { c[0] += uidPos[uid][0]; c[1] += uidPos[uid][1]; c[2] += uidPos[uid][2]; }
    c[0] /= ids.length; c[1] /= ids.length; c[2] /= ids.length;

    // Covariance matrix (symmetric).
    let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0;
    let mxX = -Infinity, mxY = -Infinity, mxZ = -Infinity;
    for (const uid of ids) {
      const dx = uidPos[uid][0] - c[0], dy = uidPos[uid][1] - c[1], dz = uidPos[uid][2] - c[2];
      xx += dx * dx; xy += dx * dy; xz += dx * dz; yy += dy * dy; yz += dy * dz; zz += dz * dz;
      if (Math.abs(dx) > mxX) mxX = Math.abs(dx);
      if (Math.abs(dy) > mxY) mxY = Math.abs(dy);
      if (Math.abs(dz) > mxZ) mxZ = Math.abs(dz);
    }
    // Power iteration for the dominant eigenvector; seed with the widest axis.
    let vx = mxX, vy = mxY, vz = mxZ;
    let vl = Math.hypot(vx, vy, vz) || 1; vx /= vl; vy /= vl; vz /= vl;
    for (let it = 0; it < 24; it++) {
      const nx = xx * vx + xy * vy + xz * vz;
      const ny = xy * vx + yy * vy + yz * vz;
      const nz = xz * vx + yz * vy + zz * vz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      vx = nx / nl; vy = ny / nl; vz = nz / nl;
    }

    // Pin the two end caps along the PCA axis (projected distance from centroid).
    let tMin = Infinity, tMax = -Infinity;
    for (const uid of ids) {
      const t = (uidPos[uid][0] - c[0]) * vx + (uidPos[uid][1] - c[1]) * vy + (uidPos[uid][2] - c[2]) * vz;
      if (t < tMin) tMin = t;
      if (t > tMax) tMax = t;
    }
    const span = tMax - tMin || 1;
    const loT = tMin + endMargin * span;
    const hiT = tMax - endMargin * span;
    // Sum Forearm-bone weight in each cap region; the heavier one is the elbow.
    let loFore = 0, hiFore = 0;
    for (const uid of ids) {
      axisDir[uid * 3] = vx; axisDir[uid * 3 + 1] = vy; axisDir[uid * 3 + 2] = vz;
      const t = (uidPos[uid][0] - c[0]) * vx + (uidPos[uid][1] - c[1]) * vy + (uidPos[uid][2] - c[2]) * vz;
      if (t <= loT) { pinned[uid] = 1; loFore += uidForearmW[uid] - uidHandW[uid]; }
      else if (t >= hiT) { pinned[uid] = 1; hiFore += uidForearmW[uid] - uidHandW[uid]; }
    }
    let elbowSign = 0;
    if (loFore !== hiFore) elbowSign = hiFore > loFore ? 1 : -1;
    const elbowCut = elbowSign > 0 ? hiT : loT;
    compData.push({ ids, c, axis: [vx, vy, vz], span, elbowSign, elbowCut });
  }

  // Taubin (λ then μ), but RADIAL ONLY: remove the displacement component along
  // each arm's long axis so cross-sections round out without the tube changing
  // length or the caps sliding inward.
  const lambda = 0.5;
  const mu = -0.53;
  const pass = (factor: number) => {
    const out: Vec3[] = uidPos.map((p) => [p[0], p[1], p[2]]);
    for (let uid = 0; uid < uidPos.length; uid++) {
      if (pinned[uid]) continue;
      const nb = neighbors[uid];
      if (nb.size === 0) continue;
      let cx = 0, cy = 0, cz = 0;
      for (const j of nb) { cx += uidPos[j][0]; cy += uidPos[j][1]; cz += uidPos[j][2]; }
      cx /= nb.size; cy /= nb.size; cz /= nb.size;
      const p = uidPos[uid];
      let dx = factor * (cx - p[0]), dy = factor * (cy - p[1]), dz = factor * (cz - p[2]);
      const ax = axisDir[uid * 3], ay = axisDir[uid * 3 + 1], az = axisDir[uid * 3 + 2];
      const along = dx * ax + dy * ay + dz * az; // project out axial component
      dx -= along * ax; dy -= along * ay; dz -= along * az;
      out[uid] = [p[0] + dx, p[1] + dy, p[2] + dz];
    }
    for (let uid = 0; uid < uidPos.length; uid++) uidPos[uid] = out[uid];
  };
  for (let i = 0; i < iters; i++) {
    pass(lambda);
    pass(mu);
  }

  // Extend + fatten the elbow cap so the bare forearm overlaps the upper-arm
  // sleeve (which lives on a separate Body mesh) and the elbow gap disappears.
  // Only runs when the Forearm/Hand bones were supplied AND we could tell the
  // two caps apart; otherwise it is a no-op (length/shape untouched).
  if ((elbowExtend !== 0 || elbowFatten !== 1)) {
    for (const cd of compData) {
      if (cd.elbowSign === 0) continue;
      const [vx, vy, vz] = cd.axis;
      const c = cd.c;
      const push = cd.elbowSign * elbowExtend * cd.span; // toward the upper arm
      for (const uid of cd.ids) {
        const p = uidPos[uid];
        const t = (p[0] - c[0]) * vx + (p[1] - c[1]) * vy + (p[2] - c[2]) * vz;
        const inElbowCap = cd.elbowSign > 0 ? t >= cd.elbowCut : t <= cd.elbowCut;
        if (!inElbowCap) continue;
        // Radial component (perpendicular to the arm axis) — fatten it.
        const rx = p[0] - c[0] - t * vx;
        const ry = p[1] - c[1] - t * vy;
        const rz = p[2] - c[2] - t * vz;
        uidPos[uid] = [
          c[0] + (t + push) * vx + rx * elbowFatten,
          c[1] + (t + push) * vy + ry * elbowFatten,
          c[2] + (t + push) * vz + rz * elbowFatten,
        ];
      }
    }
  }

  // Write smoothed unique positions back to every vertex sharing them.
  for (let i = 0; i < verts.length; i++) {
    const p = uidPos[vertUid[i]];
    verts[i].p = [p[0], p[1], p[2]];
  }
}

/**
 * Subdivide + round every *bare* arm SkinnedMesh (`*_arms_A`) under `root`.
 * Bracered/gauntleted arms (`_B`/`_C`) keep their authored hard armor edges.
 */
export function smoothBareLimbs(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.SkinnedMesh)) return;
    if (!/arms_a$/i.test(node.name)) return;
    const geom = node.geometry;
    if (geom.userData.limbRounded) return;
    // Resolve which skeleton bone indices are Forearm vs Hand, so the elbow cap
    // (Forearm-weighted) can be told from the wrist/hand cap and only the elbow
    // is grown toward the upper-arm sleeve. Bones are unified Bip001 across races.
    const forearmBones = new Set<number>();
    const handBones = new Set<number>();
    const bones = node.skeleton?.bones ?? [];
    bones.forEach((b, i) => {
      if (/forearm/i.test(b.name)) forearmBones.add(i);
      else if (/hand/i.test(b.name)) handBones.add(i);
    });
    const result = subdivideAndRoundLimb(geom, { forearmBones, handBones });
    if (result !== geom) {
      node.geometry = result;
      geom.dispose(); // toNonIndexed() made a fresh geometry — free the old GPU buffers
    }
    result.userData.limbRounded = true;
    result.userData.normalsSmoothed = true; // already welded inside; skip the later pass
  });
}
