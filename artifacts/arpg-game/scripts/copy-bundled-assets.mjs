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
const ARPG_PUBLIC = join(ARPG_ROOT, "public");

/** dest path relative to arpg public/ */
const BUNDLES = [
  "assets/grudges/weapons",
  "assets/grudges/ww2",
  "assets/grudges/heavy/heavy.fbx",
  "assets/grudges/heavy/anim/knockout",
  "assets/grudges/heavy/anim/parkour",
  "assets/grudges/heavy/anim/shotgun",
  "assets/grudges/heavy/anim/bow",
  "assets/grudges/heavy/anim/rifle",
  "assets/grudges/heavy/anim/marvel",
  "assets/grudges/heavy/anim/extra",
  "assets/grudges/heavy/anim/venom",
  "assets/grudges/squad",
  "assets/grudges/course/obstacle-course.glb",
  "assets/danger/racalvin.glb",
  "assets/danger/dj-booth.glb",
  "assets/danger/anims",
];

const PUBLIC = ARPG_PUBLIC;

function resolveSource(rel) {
  for (const root of [VIEWER_PUBLIC, ARPG_PUBLIC]) {
    const candidate = join(root, rel);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

for (const rel of BUNDLES) {
  const src = resolveSource(rel);
  const dest = join(PUBLIC, rel);
  if (!src) {
    console.warn(`[copy-bundled-assets] skip missing source: ${rel}`);
    continue;
  }
  // Already staged under arpg-game/public — copying onto itself deletes the tree.
  if (resolve(src) === resolve(dest)) {
    console.log(`[copy-bundled-assets] already in place: ${rel}`);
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