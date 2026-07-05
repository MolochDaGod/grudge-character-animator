/**
 * Stage Danger Room assets into arpg-game/public/assets/danger/:
 *   - racalvin.glb, dj-booth.glb (when found on disk)
 *   - hip-hop-dancing.fbx (DJ dance clip)
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ARPG_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const DEST = join(ARPG_ROOT, "public/assets/danger");
const DOCS = join(process.env.USERPROFILE ?? "", "Documents");

const SEARCH_ROOTS = [
  join(DOCS, "grudgecontroller", "artifacts", "animator", "public"),
  join(DOCS, "animator", "animator", "public"),
  join(DOCS, "Character-Animator-two", "Character-Animator-two", "artifacts", "character-viewer", "public"),
  join("D:", ".downloads"),
  join(process.env.USERPROFILE ?? "", ".downloads"),
  join(process.env.USERPROFILE ?? "", "Downloads"),
];

function findFile(name) {
  for (const root of SEARCH_ROOTS) {
    if (!existsSync(root)) continue;
    const hit = walk(root, name);
    if (hit) return hit;
  }
  return null;
}

function walk(dir, name) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    try {
      if (statSync(full).isDirectory()) {
        const hit = walk(full, name);
        if (hit) return hit;
      } else if (entry.toLowerCase() === name.toLowerCase()) {
        return full;
      }
    } catch {
      /* skip */
    }
  }
  return null;
}

mkdirSync(DEST, { recursive: true });
mkdirSync(join(DEST, "anims"), { recursive: true });

const HEAVY_EXTRA = join(
  ARPG_ROOT,
  "public/assets/grudges/heavy/anim/extra/hip-hop-dancing.fbx",
);

const RIGGED_RACALVIN = join("D:", "Games", "Models", "dist (4)", "dist", "public", "models", "racalvin.glb");

const copies = [
  ["racalvin.glb", "racalvin.glb"],
  ["dj-booth.glb", "dj-booth.glb"],
  ["hip-hop-dancing.fbx", "anims/hip-hop-dancing.fbx"],
];

const ALT_SOURCES = {
  "dj-booth.glb": [
    join("D:", ".downloads", "tf2020_dj_booth_indoor_proj._mapping_concept.glb"),
    join(process.env.USERPROFILE ?? "", ".downloads", "tf2020_dj_booth_indoor_proj._mapping_concept.glb"),
    join(process.env.USERPROFILE ?? "", "Downloads", "tf2020_dj_booth_indoor_proj._mapping_concept.glb"),
  ],
};

let staged = 0;
for (const [fileName, destRel] of copies) {
  const src =
    (fileName === "racalvin.glb" && existsSync(RIGGED_RACALVIN) ? RIGGED_RACALVIN : null) ??
    findFile(fileName) ??
    (ALT_SOURCES[fileName] ?? []).find((p) => existsSync(p)) ??
    null;
  const dest = join(DEST, destRel);
  if (src) {
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(src, dest);
    console.log(`[stage-danger-assets] ${destRel} ← ${src}`);
    staged++;
  } else if (existsSync(dest)) {
    console.log(`[stage-danger-assets] ${destRel} already staged`);
    staged++;
  } else {
    console.warn(`[stage-danger-assets] missing ${fileName}`);
  }
}

const hop = findFile("hip-hop-dancing.fbx");
if (hop) {
  mkdirSync(dirname(HEAVY_EXTRA), { recursive: true });
  copyFileSync(hop, HEAVY_EXTRA);
  console.log(`[stage-danger-assets] heavy anim/extra/hip-hop-dancing.fbx ← ${hop}`);
}

console.log(`[stage-danger-assets] done (${staged}/${copies.length} files)`);