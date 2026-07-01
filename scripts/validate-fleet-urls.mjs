#!/usr/bin/env node
/**
 * Fail CI if grudge6 apps still reference deprecated ObjectStore mirrors.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const BANNED = [
  "molochdagod.github.io/ObjectStore",
  "molochdagod.github.io/objectstore",
  "grudge-objectstore.pages.dev",
];

const SCAN_DIRS = [
  "artifacts/grudge-game/src",
  "artifacts/character-viewer/src",
];

const ALLOWLIST = new Set([
  path.normalize("lib/fleet-urls/src/index.ts"),
]);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = path.relative(root, full);
    if (ALLOWLIST.has(path.normalize(rel))) continue;
    const st = fs.statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|mjs)$/.test(name)) out.push(full);
  }
  return out;
}

const hits = [];
for (const dir of SCAN_DIRS) {
  for (const file of walk(path.join(root, dir))) {
    const text = fs.readFileSync(file, "utf8");
    for (const banned of BANNED) {
      if (text.includes(banned)) {
        hits.push({ file: path.relative(root, file), banned });
      }
    }
  }
}

if (hits.length) {
  console.error("❌ Deprecated fleet hosts found in grudge6 source:\n");
  for (const h of hits) {
    console.error(`  ${h.file} → ${h.banned}`);
  }
  console.error("\nUse @workspace/fleet-urls (objectstore.grudge-studio.com) instead.");
  process.exit(1);
}

console.log("✅ No deprecated ObjectStore hosts in grudge-game / character-viewer src");