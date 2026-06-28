/**
 * Stage missing bow/shotgun/rifle/pistol stance clips by copying from packs
 * that exist on R2 (shooter + pistol). Keeps heavyClips.ts paths unchanged
 * until the real packs are uploaded.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ARPG_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const ANIM_ROOT = join(ARPG_ROOT, "public/assets/grudges/heavy/anim");
const CDN = "https://assets.grudge-studio.com/assets/grudges/heavy/anim";

/** [destPack/file, sourcePack/file] */
const FALLBACKS = [
  ["shotgun/aiming-idle", "shooter/idle-aiming"],
  ["shotgun/run", "shooter/run-forward"],
  ["shotgun/walking", "shooter/walk-forward"],
  ["shotgun/walking-backwards", "shooter/walk-backward"],
  ["shotgun/run-backwards", "shooter/run-backward"],
  ["shotgun/strafe-left", "shooter/walk-left"],
  ["shotgun/strafe-right", "shooter/walk-right"],
  ["shotgun/firing", "shooter/idle-aiming"],
  ["shotgun/reload", "shooter/idle-crouching"],
  ["shotgun/jump", "shooter/jump-up"],
  ["rifle/downrange-aiming-idle", "shooter/idle-aiming"],
  ["bow/idle", "shooter/idle"],
  ["bow/aim-idle", "shooter/idle-aiming"],
  ["bow/draw", "shooter/idle-aiming"],
  ["bow/overdraw", "shooter/idle-aiming"],
  ["bow/recoil", "shooter/idle-aiming"],
  ["bow/equip", "shooter/idle"],
  ["bow/disarm", "shooter/idle"],
  ["bow/run-forward", "shooter/run-forward"],
  ["bow/run-back", "shooter/run-backward"],
  ["bow/run-left", "shooter/run-left"],
  ["bow/run-right", "shooter/run-right"],
  ["bow/walk-forward", "shooter/walk-forward"],
  ["bow/walk-back", "shooter/walk-backward"],
  ["bow/walk-left", "shooter/walk-left"],
  ["bow/walk-right", "shooter/walk-right"],
  ["bow/aim-walk-forward", "shooter/walk-forward"],
  ["bow/aim-walk-back", "shooter/walk-backward"],
  ["bow/aim-walk-left", "shooter/walk-left"],
  ["bow/aim-walk-right", "shooter/walk-right"],
  ["pistol/pistol-shooting", "pistol/pistol-strafe"],
  ["pistol/pistol-reload", "pistol/pistol-stand-to-kneel"],
];

async function fetchBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

let staged = 0;
for (const [dest, src] of FALLBACKS) {
  const destPath = join(ANIM_ROOT, `${dest}.fbx`);
  if (existsSync(destPath)) {
    console.log(`[stage-stance-fallbacks] ${dest}.fbx already staged`);
    staged++;
    continue;
  }
  const url = `${CDN}/${src}.fbx`;
  try {
    mkdirSync(dirname(destPath), { recursive: true });
    const bytes = await fetchBytes(url);
    writeFileSync(destPath, bytes);
    console.log(`[stage-stance-fallbacks] ${dest}.fbx ← ${src}.fbx`);
    staged++;
  } catch (err) {
    console.warn(`[stage-stance-fallbacks] missing ${dest}.fbx:`, err);
  }
}

console.log(`[stage-stance-fallbacks] done (${staged}/${FALLBACKS.length} files)`);