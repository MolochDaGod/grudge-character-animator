/**
 * Import Meshy King of Pirates Racalvin GLB for Danger Room DJ.
 *
 *   pnpm --filter @workspace/scripts run process-racalvin
 */
import { mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import {
  dedup,
  flatten,
  getBounds,
  join as joinMesh,
  prune,
  reorder,
  textureCompress,
  weld,
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

const REPO = resolve(fileURLToPath(import.meta.url), "../../..");
const DEFAULT_IN = join(
  REPO,
  "artifacts/arpg-game/.cache/racalvin-import/Meshy_AI_King_of_Pirates_biped/Meshy_AI_King_of_Pirates_biped_Character_output.glb",
);
const DEFAULT_OUT = join(REPO, "artifacts/arpg-game/public/assets/danger/racalvin.glb");
const TARGET_HEIGHT = 1.8;

const inputPath = resolve(
  process.argv.includes("--in")
    ? process.argv[process.argv.indexOf("--in") + 1]!
    : DEFAULT_IN,
);
const outputPath = resolve(
  process.argv.includes("--out")
    ? process.argv[process.argv.indexOf("--out") + 1]!
    : DEFAULT_OUT,
);

if (!existsSync(inputPath)) {
  console.error(`[racalvin] missing: ${inputPath}`);
  process.exit(1);
}

console.log(`[racalvin] in=${inputPath}`);
console.log(`[racalvin] out=${outputPath}`);

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(inputPath);
const root = doc.getRoot();
const scene = root.listScenes()[0] ?? root;
const before = getBounds(scene);
const rawH = before.max[1] - before.min[1];
const scale = TARGET_HEIGHT / (rawH || 1);
console.log("[racalvin] bounds raw:", before, "scale:", scale.toFixed(4));

if (Math.abs(scale - 1) > 0.01) {
  const S = [scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, scale, 0, 0, 0, 0, 1];
  const mul = (a: number[], b: number[]): number[] => {
    const o = new Array<number>(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
        o[c * 4 + r] = s;
      }
    }
    return o;
  };
  for (const child of scene.listChildren()) {
    child.setMatrix(mul(S, child.getMatrix()));
  }
}

const placed = getBounds(scene);
const minY = placed.min[1];
const cx = (placed.min[0] + placed.max[0]) / 2;
const cz = (placed.min[2] + placed.max[2]) / 2;
const T = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -cx, -minY, -cz, 1];
const mul = (a: number[], b: number[]): number[] => {
  const o = new Array<number>(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
      o[c * 4 + r] = s;
    }
  }
  return o;
};
for (const child of scene.listChildren()) {
  child.setMatrix(mul(T, child.getMatrix()));
}

await MeshoptEncoder.ready;
await doc.transform(
  flatten(),
  weld({ tolerance: 0.0001 }),
  dedup(),
  joinMesh(),
  prune(),
  reorder({ encoder: MeshoptEncoder, target: "size" }),
  textureCompress({ targetFormat: "webp", resize: [2048, 2048], quality: 90 }),
);

await mkdir(dirname(outputPath), { recursive: true });
await io.write(outputPath, doc);
const outSize = (await stat(outputPath)).size;
console.log(`[racalvin] wrote ${(outSize / 1024 / 1024).toFixed(2)} MB`);
await writeFile(
  outputPath.replace(/\.glb$/i, ".json"),
  JSON.stringify({ source: inputPath, height: TARGET_HEIGHT, bounds: getBounds(scene) }, null, 2),
);