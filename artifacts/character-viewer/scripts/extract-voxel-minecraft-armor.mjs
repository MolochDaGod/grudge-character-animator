/**
 * Extract isolated armor sets from realistic_minecraft_armor.glb.
 *
 * Usage:
 *   node scripts/extract-voxel-minecraft-armor.mjs
 *   node scripts/extract-voxel-minecraft-armor.mjs --src "D:/Games/Models/realistic_minecraft_armor.glb"
 *
 * Requires: npm i -D @gltf-transform/core @gltf-transform/functions (or run via npx)
 *
 * Best practices:
 *  - Never equip whole multipack
 *  - One GLB per set under public/assets/voxel/armor/sets/
 *  - Then: gltf-transform optimize + meshopt/draco → R2
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const SETS = [
  { id: "leather_1", node: "Leather_1" },
  { id: "leather_2", node: "Leather_2" },
  { id: "iron", node: "Iron" },
  { id: "gold", node: "Gold" },
  { id: "magic_1", node: "Magic_1" },
  { id: "magic_2", node: "Magic_2" },
];

const srcArg = process.argv.find((a) => a.startsWith("--src="));
const SRC =
  srcArg?.slice(6) ||
  process.env.VOXEL_ARMOR_SRC ||
  "D:/Games/Models/realistic_minecraft_armor.glb";

const OUT_DIR = path.join(root, "public/assets/voxel/armor/sets");
const PACK_OUT = path.join(root, "public/assets/voxel/armor/realistic_minecraft_armor.glb");

async function main() {
  if (!fs.existsSync(SRC)) {
    console.error("Source missing:", SRC);
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(PACK_OUT), { recursive: true });

  // Always stage full pack for offline isolation loaders
  if (!fs.existsSync(PACK_OUT) || fs.statSync(PACK_OUT).size < 1000) {
    console.log("Copying multipack →", PACK_OUT);
    fs.copyFileSync(SRC, PACK_OUT);
  }

  // Prefer gltf-transform if available
  let NodeIO, prune, dedup, cloneDocument;
  try {
    const core = await import("@gltf-transform/core");
    const fns = await import("@gltf-transform/functions");
    NodeIO = core.NodeIO;
    prune = fns.prune;
    dedup = fns.dedup;
    cloneDocument = fns.cloneDocument;
  } catch {
    console.warn(
      "@gltf-transform not installed — pack copied only. Run: pnpm add -D @gltf-transform/core @gltf-transform/functions",
    );
    writeManifest(false);
    return;
  }

  const io = new NodeIO();
  console.log("Reading", SRC);
  const doc = await io.read(SRC);
  const root = doc.getRoot();

  for (const set of SETS) {
    const found = root.listNodes().some((n) => n.getName() === set.node);
    if (!found) {
      console.warn("Node not found:", set.node);
      continue;
    }

    const outDoc = cloneDocument(doc);
    const outRoot = outDoc.getRoot();

    // Detach scene children that don't contain the target armor group
    for (const scene of outRoot.listScenes()) {
      for (const child of [...scene.listChildren()]) {
        let ok = false;
        const stack = [child];
        while (stack.length) {
          const x = stack.pop();
          if (x.getName() === set.node) ok = true;
          stack.push(...x.listChildren());
        }
        if (!ok) scene.removeChild(child);
      }
    }

    await outDoc.transform(dedup(), prune());
    const outPath = path.join(OUT_DIR, `${set.id}.glb`);
    await io.write(outPath, outDoc);
    console.log("Wrote", outPath, fs.statSync(outPath).size);
  }

  writeManifest(true);
}

function writeManifest(extracted) {
  const manifest = {
    packId: "realistic_minecraft_armor",
    source: SRC,
    stagedPack: "/assets/voxel/armor/realistic_minecraft_armor.glb",
    extracted,
    sets: SETS.map((s) => ({
      id: s.id,
      nodeName: s.node,
      path: extracted
        ? `/assets/voxel/armor/sets/${s.id}.glb`
        : `/assets/voxel/armor/realistic_minecraft_armor.glb#${s.node}`,
    })),
    rules: [
      "Isolate by node name — never dump whole multipack into scene",
      "Exclude Stand and Font from equip",
      "Optimize with meshopt/draco before R2 upload",
      "Fit to SI 1.8m relative to voxel player",
    ],
  };
  const p = path.join(root, "public/assets/voxel/armor/manifest.json");
  fs.writeFileSync(p, JSON.stringify(manifest, null, 2));
  console.log("Manifest", p);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
