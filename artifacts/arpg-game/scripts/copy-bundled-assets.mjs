/**
 * Copy small grudges asset subtrees that may be missing from the R2 CDN into
 * arpg-game's public/ folder so Vercel (and other standalone deploys) can serve
 * them same-origin. Heavy model + animation clips still load from R2 via
 * setAssetBase(); only paths listed in setSameOriginPrefixes() in main.tsx
 * resolve locally.
 */
import { cpSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ARPG_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const REPO_ROOT = resolve(ARPG_ROOT, "../..");
const VIEWER_PUBLIC = join(REPO_ROOT, "artifacts/character-viewer/public");

/** source path relative to character-viewer/public → dest under arpg public */
const BUNDLES = [
  "assets/grudges/weapons",
  "assets/grudges/ww2",
  "assets/grudges/heavy/heavy.fbx",
  "assets/grudges/heavy/anim/knockout",
  "assets/grudges/squad",
  "assets/grudges/course/obstacle-course.glb",
];

const PUBLIC = join(ARPG_ROOT, "public");

for (const rel of BUNDLES) {
  const src = join(VIEWER_PUBLIC, rel);
  const dest = join(PUBLIC, rel);
  if (!existsSync(src)) {
    console.warn(`[copy-bundled-assets] skip missing source: ${src}`);
    continue;
  }
  mkdirSync(dirname(dest), { recursive: true });
  const isFile = !statSync(src).isDirectory();
  if (isFile) {
    cpSync(src, dest);
  } else {
    rmSync(dest, { recursive: true, force: true });
    cpSync(src, dest, { recursive: true });
  }
  console.log(`[copy-bundled-assets] ${rel} → public/${rel}`);
}