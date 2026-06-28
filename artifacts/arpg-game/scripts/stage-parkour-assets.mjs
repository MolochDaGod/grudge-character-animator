/**
 * Ensure parkour traversal clips exist under public/assets/grudges/heavy/anim/parkour/.
 * Prefer local sources; fall back to action-pack clips from the R2 CDN at build time.
 */
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ARPG_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const PARKOUR_DIR = join(ARPG_ROOT, "public/assets/grudges/heavy/anim/parkour");
const CDN = "https://assets.grudge-studio.com";

const CLIPS = [
  {
    dest: "stand-to-roll.fbx",
    localCandidates: [
      join(PARKOUR_DIR, "stand-to-roll.fbx"),
      join(ARPG_ROOT, "public/assets/grudges/heavy/anim/action/falling-to-roll.fbx"),
    ],
    cdnFallback: `${CDN}/assets/grudges/heavy/anim/action/falling-to-roll.fbx`,
  },
  {
    dest: "sliding.fbx",
    localCandidates: [
      join(PARKOUR_DIR, "sliding.fbx"),
      join(ARPG_ROOT, "public/assets/grudges/heavy/anim/action/crouched-sneaking-right.fbx"),
    ],
    cdnFallback: `${CDN}/assets/grudges/heavy/anim/action/crouched-sneaking-right.fbx`,
  },
];

mkdirSync(PARKOUR_DIR, { recursive: true });

async function fetchToFile(url, dest) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
}

let staged = 0;
for (const clip of CLIPS) {
  const dest = join(PARKOUR_DIR, clip.dest);
  if (existsSync(dest)) {
    console.log(`[stage-parkour-assets] ${clip.dest} already staged`);
    staged++;
    continue;
  }
  const local = clip.localCandidates.find((p) => existsSync(p));
  if (local) {
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(local, dest);
    console.log(`[stage-parkour-assets] ${clip.dest} ← ${local}`);
    staged++;
    continue;
  }
  try {
    await fetchToFile(clip.cdnFallback, dest);
    console.log(`[stage-parkour-assets] ${clip.dest} ← ${clip.cdnFallback}`);
    staged++;
  } catch (err) {
    console.warn(`[stage-parkour-assets] missing ${clip.dest}:`, err);
  }
}

console.log(`[stage-parkour-assets] done (${staged}/${CLIPS.length} files)`);