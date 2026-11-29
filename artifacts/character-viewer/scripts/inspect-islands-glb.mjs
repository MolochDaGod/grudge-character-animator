import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dir = path.dirname(fileURLToPath(import.meta.url));
const glbPath = path.resolve(
  __dir,
  "../public/assets/world/airship/interdimensional_floating_islands.glb",
);
const buf = fs.readFileSync(glbPath);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
const names = [];
function walk(n, depth = 0) {
  if (!n) return;
  const tag = n.mesh != null ? " [mesh]" : "";
  names.push(`${"  ".repeat(depth)}${n.name || "(anon)"}${tag}`);
  if (n.children) for (const i of n.children) walk(json.nodes[i], depth + 1);
}
if (json.scenes?.[0]?.nodes) {
  for (const i of json.scenes[0].nodes) walk(json.nodes[i]);
}
const re =
  /water|fall|grass|cloud|fog|mist|island|pink|debug|helper|plane|ocean|river|stream|plant|leaf|tree|rock|foam|spray|cascade|billow|particle|fx|vfx/i;
console.log("=== matching nodes ===");
console.log(names.filter((n) => re.test(n)).join("\n") || "(none)");
console.log("=== all nodes (first 80) ===");
console.log(names.slice(0, 80).join("\n"));
console.log("=== materials ===");
console.log(
  (json.materials || [])
    .map((m, i) => `${i}: ${m.name || "(unnamed)"} alphaMode=${m.alphaMode || "OPAQUE"}`)
    .join("\n"),
);
console.log("textures", (json.textures || []).length, "images", (json.images || []).length);
