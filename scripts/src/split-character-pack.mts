// Split a multi-mesh character pack (GLB) into one OBJ per character, ready for
// Mixamo auto-rig. Bakes each node's world transform into the vertices (Sketchfab
// packs carry a -90° X root rotation for Z-up→Y-up), flips UVs to OBJ convention,
// and emits a basecolor PNG + MTL alongside each OBJ so the mesh isn't an untextured
// blob. Geometry only — no skeleton/animation (that's exactly what Mixamo adds).
//
// Usage:
//   pnpm --filter @workspace/scripts run split-character-pack <input.glb> [outDir]
// Defaults outDir to "<input-dir>/<input-name>_split".
import { NodeIO } from "@gltf-transform/core";
import { Matrix3, Matrix4, Vector3 } from "three";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";

function sanitize(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "mesh";
}

async function main() {
  const input = process.argv[2];
  if (!input) {
    console.error(
      "usage: split-character-pack <input.glb> [outDir]\n" +
        "  splits each mesh into <name>.obj (+ .mtl + _basecolor.png) for Mixamo auto-rig",
    );
    process.exit(1);
  }
  const inPath = resolve(input);
  const stem = basename(inPath, extname(inPath));
  const outDir = resolve(process.argv[3] ?? join(dirname(inPath), `${stem}_split`));
  mkdirSync(outDir, { recursive: true });

  const io = new NodeIO();
  const doc = await io.read(inPath);
  const root = doc.getRoot();

  // Map each mesh -> the node that instantiates it, so we can read its world matrix.
  const nodeForMesh = new Map<unknown, ReturnType<typeof root.listNodes>[number]>();
  for (const node of root.listNodes()) {
    const m = node.getMesh();
    if (m && !nodeForMesh.has(m)) nodeForMesh.set(m, node);
  }

  const written: string[] = [];
  const usedNames = new Set<string>();
  let index = 0;

  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const posAcc = prim.getAttribute("POSITION");
      if (!posAcc) continue;
      const mat = prim.getMaterial();

      // Name the file after the material (Heavy/Light/Medic/…) — that's the soldier
      // identity in this pack. Fall back to mesh name / index, de-duplicating.
      let base = sanitize(mat?.getName() || mesh.getName() || `character_${index}`);
      let name = base;
      let n = 2;
      while (usedNames.has(name)) name = `${base}_${n++}`;
      usedNames.add(name);
      index++;

      // ── World transform (bake the Z-up→Y-up root rotation into the geometry) ──
      const node = nodeForMesh.get(mesh);
      const world = new Matrix4().fromArray(
        node ? (node.getWorldMatrix() as number[]) : new Matrix4().toArray(),
      );
      const normalMat = new Matrix3().getNormalMatrix(world);

      const pos = posAcc.getArray() as Float32Array;
      const nrm = (prim.getAttribute("NORMAL")?.getArray() as Float32Array) || null;
      const uv = (prim.getAttribute("TEXCOORD_0")?.getArray() as Float32Array) || null;
      const idxArr = prim.getIndices()?.getArray() ?? null;
      const vertCount = pos.length / 3;

      const lines: string[] = [];
      lines.push(`# ${name} — extracted from ${basename(inPath)} (geometry only, for Mixamo auto-rig)`);
      lines.push(`mtllib ${name}.mtl`);
      lines.push(`o ${name}`);

      const v = new Vector3();
      const bbMin = new Vector3(Infinity, Infinity, Infinity);
      const bbMax = new Vector3(-Infinity, -Infinity, -Infinity);
      for (let i = 0; i < vertCount; i++) {
        v.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).applyMatrix4(world);
        bbMin.min(v);
        bbMax.max(v);
        lines.push(`v ${v.x} ${v.y} ${v.z}`);
      }
      if (uv) {
        for (let i = 0; i < vertCount; i++) {
          // glTF UV origin = top-left; OBJ = bottom-left → flip V.
          lines.push(`vt ${uv[i * 2]} ${1 - uv[i * 2 + 1]}`);
        }
      }
      if (nrm) {
        for (let i = 0; i < vertCount; i++) {
          v.set(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2])
            .applyMatrix3(normalMat)
            .normalize();
          lines.push(`vn ${v.x} ${v.y} ${v.z}`);
        }
      }

      lines.push(`usemtl ${name}`);
      const ref = (i: number) => {
        const a = i + 1; // OBJ is 1-indexed
        if (uv && nrm) return `${a}/${a}/${a}`;
        if (uv) return `${a}/${a}`;
        if (nrm) return `${a}//${a}`;
        return `${a}`;
      };
      const triCount = idxArr ? idxArr.length / 3 : vertCount / 3;
      for (let t = 0; t < triCount; t++) {
        const a = idxArr ? Number(idxArr[t * 3]) : t * 3;
        const b = idxArr ? Number(idxArr[t * 3 + 1]) : t * 3 + 1;
        const c = idxArr ? Number(idxArr[t * 3 + 2]) : t * 3 + 2;
        lines.push(`f ${ref(a)} ${ref(b)} ${ref(c)}`);
      }

      const objPath = join(outDir, `${name}.obj`);
      writeFileSync(objPath, lines.join("\n") + "\n");

      // ── Basecolor texture + MTL (so the mesh previews with its skin) ──────────
      const bcTex = mat?.getBaseColorTexture();
      const bcImg = bcTex?.getImage();
      const mtl: string[] = [`# material for ${name}`, `newmtl ${name}`, "Ka 1 1 1", "Kd 1 1 1", "Ks 0 0 0"];
      if (bcImg) {
        const texFile = `${name}_basecolor.png`;
        writeFileSync(join(outDir, texFile), Buffer.from(bcImg));
        mtl.push(`map_Kd ${texFile}`);
      }
      writeFileSync(join(outDir, `${name}.mtl`), mtl.join("\n") + "\n");

      const size = new Vector3().subVectors(bbMax, bbMin);
      written.push(
        `${name}.obj  verts=${vertCount} tris=${triCount} ` +
          `bbox≈[${size.x.toFixed(2)} × ${size.y.toFixed(2)} × ${size.z.toFixed(2)}] (Y=height)` +
          `${bcImg ? " +texture" : ""}`,
      );
    }
  }

  console.log(`Split ${written.length} character(s) → ${outDir}`);
  for (const w of written) console.log("  " + w);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
