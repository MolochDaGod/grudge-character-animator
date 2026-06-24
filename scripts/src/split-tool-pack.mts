// Split selected named nodes out of a multi-tool GLB pack into one small,
// hand-prop-ready GLB per tool. For each requested node we keep only that node's
// subtree, bake its world transform (Sketchfab packs carry a -90° X root
// rotation for Z-up→Y-up), recenter it on the origin, and prune everything else
// (other meshes, materials, textures, accessors) so each file is tiny.
//
// Usage:
//   pnpm --filter @workspace/scripts run split-tool-pack [input.glb]
// With no args it runs the GRUDGE harvest-tool extraction from the bundled
// lowpoly_village_tools_set pack. Output goes under the character-viewer assets:
//   artifacts/character-viewer/public/assets/tools/<id>/<id>.glb
import { NodeIO } from "@gltf-transform/core";
import { prune, center, dedup } from "@gltf-transform/functions";
import { mkdirSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, "../..");

const DEFAULT_PACK = resolve(
  REPO,
  "attached_assets/lowpoly_village_tools_set_1782257254479.glb",
);
const TOOLS_DIR = resolve(
  REPO,
  "artifacts/character-viewer/public/assets/tools",
);

// outputId -> node name inside the pack (sic: "scythce" is the pack's spelling).
const HARVEST_MAP: Record<string, string> = {
  pickaxe: "pickaxe",
  axe: "axe",
  shovel: "shovel",
  hoe: "hoe",
  "watering-can": "watering can",
  scythe: "scythce",
  saw: "saw",
  hammer: "claw hammer",
  poker: "poker",
  rake: "rake",
  pitchfork: "pitchfork",
};

async function extractNode(
  inPath: string,
  nodeName: string,
  outPath: string,
): Promise<boolean> {
  const io = new NodeIO();
  const doc = await io.read(inPath);
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  if (!scene) return false;

  const target = root.listNodes().find((n) => n.getName() === nodeName);
  if (!target) return false;

  // Snapshot the world matrix BEFORE reparenting, then move the node directly
  // under the scene and re-apply it so the tool keeps its upright orientation.
  const world = target.getWorldMatrix();
  const oldChildren = scene.listChildren();
  scene.addChild(target); // reparents target (detaches from its wrapper node)
  target.setMatrix(world);
  for (const c of oldChildren) scene.removeChild(c);

  await doc.transform(prune(), center({ pivot: "center" }), dedup());

  mkdirSync(dirname(outPath), { recursive: true });
  await io.write(outPath, doc);
  return true;
}

async function main() {
  const inPath = resolve(process.argv[2] ?? DEFAULT_PACK);
  if (!existsSync(inPath)) {
    console.error(`input pack not found: ${inPath}`);
    process.exit(1);
  }
  console.log(`pack: ${inPath}`);
  const written: string[] = [];
  const missing: string[] = [];
  for (const [id, nodeName] of Object.entries(HARVEST_MAP)) {
    const outPath = join(TOOLS_DIR, id, `${id}.glb`);
    const ok = await extractNode(inPath, nodeName, outPath);
    if (ok) {
      written.push(`  ✓ ${id}  ← "${nodeName}"  → ${outPath.replace(REPO + "/", "")}`);
    } else {
      missing.push(`  ✗ ${id}  (node "${nodeName}" not found)`);
    }
  }
  console.log(`\nextracted ${written.length}/${Object.keys(HARVEST_MAP).length}:`);
  for (const l of written) console.log(l);
  if (missing.length) {
    console.log("\nMISSING:");
    for (const l of missing) console.log(l);
    process.exit(1);
  }
}

void main();
