/**
 * Stage bare-bone RAC shooter clips into heavy/anim/rifle/ for Heavy retarget.
 * The racShooter pack skeleton uses Hips/Spine01 (not mixamorig) — loadHeavyClip
 * retargets these onto the mixamorig Heavy rig at runtime.
 *
 * Source order:
 *   1. Already-staged danger/anims/shooter/ (from stage-racalvin-packs.mjs)
 *   2. racShooter_Pack zip on D:/Games/Models
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ARPG_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const REPO_ROOT = resolve(ARPG_ROOT, "../..");
const SHOOTER_DIR = join(ARPG_ROOT, "public/assets/danger/anims/shooter");
const RIFLE_DIR = join(ARPG_ROOT, "public/assets/grudges/heavy/anim/rifle");
const VIEWER_RIFLE_DIR = join(
  REPO_ROOT,
  "artifacts/character-viewer/public/assets/grudges/heavy/anim/rifle",
);
const MODELS_ZIP = join("D:/Games/Models", "racShooter_Pack_1781479611507.zip");

/** @type {Record<string, string>} */
const ZIP_RENAME = {
  "rifle aiming idle.fbx": "rifle-aiming-idle.fbx",
  "firing rifle.fbx": "firing-rifle.fbx",
  "reloading.fbx": "reloading.fbx",
  "rifle run.fbx": "rifle-run.fbx",
  "rifle jump.fbx": "rifle-jump.fbx",
  "strafe left.fbx": "strafe-left.fbx",
  "strafe right.fbx": "strafe-right.fbx",
  "strafe.fbx": "strafe.fbx",
  "strafe (2).fbx": "strafe-2.fbx",
  "walking.fbx": "walking.fbx",
  "walking backwards.fbx": "walking-backwards.fbx",
  "run backwards.fbx": "run-backwards.fbx",
  "toss grenade.fbx": "toss-grenade.fbx",
  "hit reaction.fbx": "hit-reaction.fbx",
  "turning right 45 degrees.fbx": "turning-right-45-degrees.fbx",
  "turn left.fbx": "turn-left.fbx",
};

const RIFLE_FILES = Object.values(ZIP_RENAME);

function copyTo(destRoot, fileName, src) {
  const dest = join(destRoot, fileName);
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  return dest;
}

async function extractFromZip() {
  if (!existsSync(MODELS_ZIP)) return 0;
  const { execSync } = await import("node:child_process");
  const { rmSync } = await import("node:fs");
  const tmp = join(ARPG_ROOT, ".cache/heavy-rifle-extract");
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  try {
    execSync(`tar -xf "${MODELS_ZIP}" -C "${tmp}"`, { stdio: "pipe" });
  } catch (err) {
    console.warn("[stage-heavy-rifle-pack] extract failed:", err);
    return 0;
  }
  let copied = 0;
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.toLowerCase().endsWith(".fbx")) continue;
      const destName = ZIP_RENAME[entry] ?? ZIP_RENAME[entry.toLowerCase()] ?? null;
      if (!destName) continue;
      copyTo(RIFLE_DIR, destName, full);
      console.log(`[stage-heavy-rifle-pack] rifle/${destName} ← zip:${entry}`);
      copied++;
    }
  };
  walk(tmp);
  return copied;
}

function stageFromShooterDir() {
  let copied = 0;
  for (const fileName of RIFLE_FILES) {
    const src = join(SHOOTER_DIR, fileName);
    if (!existsSync(src)) continue;
    copyTo(RIFLE_DIR, fileName, src);
    console.log(`[stage-heavy-rifle-pack] rifle/${fileName} ← shooter/${fileName}`);
    copied++;
  }
  return copied;
}

function mirrorToViewer() {
  if (!existsSync(RIFLE_DIR)) return;
  let mirrored = 0;
  for (const fileName of RIFLE_FILES) {
    const src = join(RIFLE_DIR, fileName);
    if (!existsSync(src)) continue;
    copyTo(VIEWER_RIFLE_DIR, fileName, src);
    mirrored++;
  }
  if (mirrored > 0) {
    console.log(`[stage-heavy-rifle-pack] mirrored ${mirrored} clips → character-viewer`);
  }
}

mkdirSync(RIFLE_DIR, { recursive: true });

let total = stageFromShooterDir();
if (total === 0) total = await extractFromZip();

if (total === 0) {
  console.warn(
    "[stage-heavy-rifle-pack] no RAC rifle clips staged — run stage-racalvin-packs first or add racShooter zip",
  );
} else {
  mirrorToViewer();
}

console.log(`[stage-heavy-rifle-pack] done (${total} rifle retarget clips)`);