/**
 * Extract Grudge6 / Action Adventure Mixamo FBX packs from the user's Documents
 * zips into public/assets/grudges/heavy/anim/<pack>/ with kebab-case filenames.
 */
import { execSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const VIEWER_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const DOCS = join(process.env.USERPROFILE ?? "", "Documents");
const ANIM_ROOT = join(VIEWER_ROOT, "public/assets/grudges/heavy/anim");
const TMP = join(VIEWER_ROOT, ".tmp-anim-stage");

const PACKS = [
  { zip: "grudgeAction Adventure Pack.zip", pack: "action", skip: ["heavy_mixamo.fbx"] },
  { zip: "grudge6gun.zip", pack: "rifle" },
  { zip: "grudge6Magic Locomotion Pack.zip", pack: "magic" },
  { zip: "grudge6wandandpistols.zip", pack: "pistol" },
];

function toKebab(filename) {
  const base = basename(filename).replace(/\.fbx$/i, "");
  return base
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[()]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function expandZip(zipPath, destDir) {
  mkdirSync(destDir, { recursive: true });
  execSync(
    `powershell -NoProfile -Command "Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force"`,
    { stdio: "inherit" },
  );
}

mkdirSync(ANIM_ROOT, { recursive: true });
if (existsSync(TMP)) rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

let copied = 0;
let skipped = 0;

for (const { zip, pack, skip = [] } of PACKS) {
  const zipPath = join(DOCS, zip);
  if (!existsSync(zipPath)) {
    console.warn(`[stage-grudge6] skip missing zip: ${zip}`);
    continue;
  }
  const extractDir = join(TMP, pack);
  rmSync(extractDir, { recursive: true, force: true });
  expandZip(zipPath, extractDir);

  const destPack = join(ANIM_ROOT, pack);
  mkdirSync(destPack, { recursive: true });

  for (const name of readdirSync(extractDir)) {
    if (!/\.fbx$/i.test(name)) continue;
    if (skip.includes(name)) continue;
    const kebab = `${toKebab(name)}.fbx`;
    const src = join(extractDir, name);
    const dest = join(destPack, kebab);
    copyFileSync(src, dest);
    copied++;
  }
}

rmSync(TMP, { recursive: true, force: true });
console.log(`[stage-grudge6] ${copied} clips → public/assets/grudges/heavy/anim/`);