/**
 * Bake Meshy Eternal Colosseum GLB for the Danger Room colosseum preset.
 *
 *   pnpm --filter @workspace/scripts run process-colosseum-map
 *   pnpm --filter @workspace/scripts run process-colosseum-map -- --in <path> --scale 1
 */
import { mkdir, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join as pathJoin, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  flatten,
  getBounds,
  join,
  prune,
  reorder,
  textureCompress,
  weld,
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const REPO = resolve(fileURLToPath(import.meta.url), "../../..");
const DEFAULT_IN = resolve(
  process.env.USERPROFILE ?? "C:",
  "Downloads",
  "Meshy_AI_Eternal_Colosseum_0628065023_texture.glb",
);
const DEFAULT_OUT = pathJoin(
  REPO,
  "artifacts/arpg-game/public/assets/danger/colosseum.glb",
);

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  if (i < 0 || i + 1 >= process.argv.length) return fallback;
  return process.argv[i + 1]!;
}

const inputPath = resolve(arg("in", DEFAULT_IN));
const outputPath = resolve(arg("out", DEFAULT_OUT));
const scale = Number(arg("scale", "1"));
const sidecarPath = outputPath.replace(/\.glb$/i, ".json");

function mat4Mul(a: number[], b: number[]): number[] {
  const o = new Array<number>(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
      o[c * 4 + r] = s;
    }
  }
  return o;
}

console.log(`[colosseum] in=${inputPath}`);
console.log(`[colosseum] out=${outputPath}`);
console.log(`[colosseum] scale=${scale}`);

const t0 = Date.now();
const inSize = (await stat(inputPath)).size;
console.log(`[colosseum] reading ${(inSize / 1024 / 1024).toFixed(1)} MB ...`);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(inputPath);
const root = doc.getRoot();

const scene = root.listScenes()[0] ?? root;
const before = getBounds(scene);
console.log("[colosseum] bounds (raw):", before);

// Uniform scale on scene roots + floor at y=0 (centre XZ, sit on ground).
if (scale !== 1) {
  const S = [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, 1] as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  for (const child of scene.listChildren()) {
    child.setMatrix(mat4Mul(S, child.getMatrix()));
  }
}

const afterScale = getBounds(scene);
const minY = afterScale.min[1];
const cx = (afterScale.min[0] + afterScale.max[0]) / 2;
const cz = (afterScale.min[2] + afterScale.max[2]) / 2;
const T = [
  1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -cx, -minY, -cz, 1,
] as number[];
for (const child of scene.listChildren()) {
  child.setMatrix(mat4Mul(T, child.getMatrix()));
}

const placed = getBounds(scene);
console.log("[colosseum] bounds (placed):", placed);

const passes = [
  flatten(),
  weld({ tolerance: 0.0001 }),
  dedup(),
  join(),
  prune(),
];

await MeshoptEncoder.ready;
passes.push(reorder({ encoder: MeshoptEncoder, target: "size" }));

await doc.transform(...passes);

// Sharper web textures: WebP at 2K, high quality (Meshy often ships 1K JPEG).
await doc.transform(
  textureCompress({
    targetFormat: "webp",
    resize: [2048, 2048],
    quality: 92,
  }),
);

let prims = 0;
let verts = 0;
for (const m of root.listMeshes()) {
  for (const p of m.listPrimitives()) {
    prims++;
    const pos = p.getAttribute("POSITION");
    if (pos) verts += pos.getCount();
  }
}
console.log(
  `[colosseum] optimise: ${root.listMeshes().length} meshes, ${prims} prims, ${verts.toLocaleString()} verts`,
);

await mkdir(dirname(outputPath), { recursive: true });
await io.write(outputPath, doc);
const outSize = (await stat(outputPath)).size;
console.log(
  `[colosseum] wrote ${(outSize / 1024 / 1024).toFixed(1)} MB (${((outSize / inSize) * 100).toFixed(1)}% of raw)`,
);

const sidecar = {
  source: basename(inputPath),
  scale,
  floorY: 0,
  center: { x: 0, z: 0 },
  bounds: placed,
  playerSpawn: { x: 0, y: 0, z: 0 },
  generated: new Date().toISOString(),
};
await writeFile(sidecarPath, JSON.stringify(sidecar, null, 2));
console.log(`[colosseum] wrote ${sidecarPath}`);
console.log(`[colosseum] DONE in ${Date.now() - t0} ms`);