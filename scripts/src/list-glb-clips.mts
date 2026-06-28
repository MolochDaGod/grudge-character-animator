import { existsSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";

const path = process.argv[2];
if (!path || !existsSync(path)) {
  console.error("usage: tsx list-glb-clips.mts <file.glb>");
  process.exit(1);
}
const io = new NodeIO();
const doc = await io.read(path);
const anims = doc.getRoot().listAnimations().map((a) => a.getName()).sort();
console.log(`file: ${path}`);
console.log(`clips: ${anims.length}`);
for (const n of anims) console.log(n);