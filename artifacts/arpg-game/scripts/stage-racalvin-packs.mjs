/**
 * Stage Racalvin TPS animation packs from D:\Games\Models into
 * public/assets/danger/anims/ (loco + shooter native, pistol mixamorig→retarget at runtime).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ARPG_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const DEST = join(ARPG_ROOT, "public/assets/danger/anims");
const MODELS = "D:/Games/Models";

/** @type {Record<string, string>} */
const LOCO_RENAME = {
  "standing idle 01.fbx": "loco/standing-idle-01.fbx",
  "standing walk forward.fbx": "loco/standing-walk-forward.fbx",
  "standing walk back.fbx": "loco/standing-walk-back.fbx",
  "standing walk left.fbx": "loco/standing-walk-left.fbx",
  "standing walk right.fbx": "loco/standing-walk-right.fbx",
  "standing run forward.fbx": "loco/standing-run-forward.fbx",
  "standing run back.fbx": "loco/standing-run-back.fbx",
  "standing run left.fbx": "loco/standing-run-left.fbx",
  "standing run right.fbx": "loco/standing-run-right.fbx",
  "standing run forward stop.fbx": "loco/standing-run-forward-stop.fbx",
  "standing turn 90 left.fbx": "loco/standing-turn-90-left.fbx",
  "standing turn 90 right.fbx": "loco/standing-turn-90-right.fbx",
};

/** @type {Record<string, string>} */
const SHOOTER_RENAME = {
  "rifle aiming idle.fbx": "shooter/rifle-aiming-idle.fbx",
  "firing rifle.fbx": "shooter/firing-rifle.fbx",
  "reloading.fbx": "shooter/reloading.fbx",
  "rifle run.fbx": "shooter/rifle-run.fbx",
  "rifle jump.fbx": "shooter/rifle-jump.fbx",
  "strafe left.fbx": "shooter/strafe-left.fbx",
  "strafe right.fbx": "shooter/strafe-right.fbx",
  "strafe.fbx": "shooter/strafe.fbx",
  "strafe (2).fbx": "shooter/strafe-2.fbx",
  "walking.fbx": "shooter/walking.fbx",
  "walking backwards.fbx": "shooter/walking-backwards.fbx",
  "run backwards.fbx": "shooter/run-backwards.fbx",
  "toss grenade.fbx": "shooter/toss-grenade.fbx",
  "hit reaction.fbx": "shooter/hit-reaction.fbx",
  "turning right 45 degrees.fbx": "shooter/turning-right-45-degrees.fbx",
  "turn left.fbx": "shooter/turn-left.fbx",
};

/** @type {Record<string, string>} */
const PISTOL_RENAME = {
  "pistol idle.fbx": "pistol/pistol-idle.fbx",
  "pistol kneeling idle.fbx": "pistol/pistol-kneeling-idle.fbx",
  "pistol walk.fbx": "pistol/pistol-walk.fbx",
  "pistol walk backward.fbx": "pistol/pistol-walk-backward.fbx",
  "pistol walk arc.fbx": "pistol/pistol-walk-arc.fbx",
  "pistol walk arc (2).fbx": "pistol/pistol-walk-arc-2.fbx",
  "pistol walk backward arc.fbx": "pistol/pistol-walk-backward-arc.fbx",
  "pistol walk backward arc (2).fbx": "pistol/pistol-walk-backward-arc-2.fbx",
  "pistol run.fbx": "pistol/pistol-run.fbx",
  "pistol run backward.fbx": "pistol/pistol-run-backward.fbx",
  "pistol run arc.fbx": "pistol/pistol-run-arc.fbx",
  "pistol run arc (2).fbx": "pistol/pistol-run-arc-2.fbx",
  "pistol run backward arc.fbx": "pistol/pistol-run-backward-arc.fbx",
  "pistol run backward arc (2).fbx": "pistol/pistol-run-backward-arc-2.fbx",
  "pistol strafe.fbx": "pistol/pistol-strafe.fbx",
  "pistol strafe (2).fbx": "pistol/pistol-strafe-2.fbx",
  "pistol jump.fbx": "pistol/pistol-jump.fbx",
  "pistol jump (2).fbx": "pistol/pistol-jump-2.fbx",
  "pistol stand to kneel.fbx": "pistol/pistol-stand-to-kneel.fbx",
  "pistol kneel to stand.fbx": "pistol/pistol-kneel-to-stand.fbx",
};

const PACKS = [
  {
    zip: join(MODELS, "racalvin_Locomotion_Pack_1781860746419.zip"),
    rename: LOCO_RENAME,
  },
  {
    zip: join(MODELS, "racShooter_Pack_1781479611507.zip"),
    rename: SHOOTER_RENAME,
  },
  {
    zip: join(MODELS, "Pistol_Handgun_Locomotion_Pack_1781127949784.zip"),
    rename: PISTOL_RENAME,
  },
];

const PISTOL_PULL_SRC = join(MODELS, "racspistolpull_1781482119353.fbx");
const PISTOL_PULL_DEST = join(DEST, "pistol-pull.fbx");

const RIGGED_GLB_SOURCES = [
  join(MODELS, "dist (4)", "dist", "public", "models", "racalvin.glb"),
  join(
    ARPG_ROOT,
    "public/assets/danger/racalvin.glb",
  ),
];

function kebabFromFbx(name) {
  return name
    .replace(/\.fbx$/i, "")
    .replace(/\s+\((\d+)\)/g, "-$1")
    .replace(/\s+/g, "-")
    .toLowerCase();
}

async function extractZip(zipPath, renameMap) {
  if (!existsSync(zipPath)) {
    console.warn(`[stage-racalvin-packs] missing zip: ${zipPath}`);
    return 0;
  }
  const { execSync } = await import("node:child_process");
  const { rmSync } = await import("node:fs");
  const tmp = join(
    ARPG_ROOT,
    ".cache/racalvin-pack-extract",
    zipPath.replace(/[\\/:*?"<>|]/g, "_"),
  );
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  try {
    execSync(`tar -xf "${zipPath}" -C "${tmp}"`, { stdio: "pipe" });
  } catch (err) {
    console.warn(`[stage-racalvin-packs] extract failed ${zipPath}:`, err);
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
      const destRel = renameMap[entry] ?? renameMap[entry.toLowerCase()] ?? null;
      if (!destRel) {
        console.warn(`[stage-racalvin-packs] unmapped ${entry} (from ${zipPath})`);
        continue;
      }
      stageOne(full, join(DEST, destRel), true);
      copied++;
    }
  };
  walk(tmp);
  return copied;
}

function stageOne(src, dest, force = false) {
  const rel = dest.replace(DEST + "/", "").replace(DEST + "\\", "");
  if (existsSync(dest) && !force) {
    console.log(`[stage-racalvin-packs] ${rel} already staged`);
    return;
  }
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(src, dest);
  console.log(`[stage-racalvin-packs] ${rel} ← ${src}`);
}

mkdirSync(DEST, { recursive: true });

let total = 0;
for (const pack of PACKS) {
  total += await extractZip(pack.zip, pack.rename);
}

if (existsSync(PISTOL_PULL_SRC)) {
  stageOne(PISTOL_PULL_SRC, PISTOL_PULL_DEST);
  total++;
} else if (existsSync(PISTOL_PULL_DEST)) {
  console.log("[stage-racalvin-packs] pistol-pull.fbx already staged");
  total++;
} else {
  console.warn("[stage-racalvin-packs] missing pistol pull FBX");
}

const RACALVIN_DEST = join(ARPG_ROOT, "public/assets/danger/racalvin.glb");
const rigged = RIGGED_GLB_SOURCES.find((p) => existsSync(p) && p !== RACALVIN_DEST);
if (rigged) {
  mkdirSync(dirname(RACALVIN_DEST), { recursive: true });
  copyFileSync(rigged, RACALVIN_DEST);
  console.log(`[stage-racalvin-packs] racalvin.glb ← ${rigged}`);
} else if (existsSync(RACALVIN_DEST)) {
  console.log("[stage-racalvin-packs] racalvin.glb already staged");
} else {
  console.warn("[stage-racalvin-packs] missing rigged racalvin.glb");
}

console.log(`[stage-racalvin-packs] done (${total} anim files)`);