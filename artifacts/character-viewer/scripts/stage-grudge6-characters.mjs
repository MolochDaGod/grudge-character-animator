/**
 * Stage grudges-era character bodies from the user's Documents zips:
 *   - Heavy_mixamo.fbx  → public/assets/grudges/heavy/heavy.fbx
 *   - vietnam_soldier_pack.glb → squad/<id>/ textures (+ <id>.fbx when Mixamo-rigged)
 *
 * Scout/Medic/Tank/Light/Light II ship as OBJ+PNG until their Mixamo FBX is dropped
 * into squad/<id>/<id>.fbx; the runtime falls back to Heavy's rig + squad texture.
 */
import { execSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
} from "node:fs";
import { dirname as pathDirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const VIEWER_ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const DOCS = join(process.env.USERPROFILE ?? "", "Documents");
const GRUDGES_ROOT = join(VIEWER_ROOT, "public/assets/grudges");
const TMP = join(VIEWER_ROOT, ".tmp-char-stage");

const HEAVY_ZIPS = [
  "grudgeAction Adventure Pack.zip",
  "grudge  8-Way Locomotion Pack.zip",
  "grudgeFarming Pack.zip",
  "grudgepistol.zio.zip",
];

const SQUAD_IDS = ["scout", "medic", "tank", "light", "light-2"];

function expandZip(zipPath, destDir) {
  mkdirSync(destDir, { recursive: true });
  execSync(
    `powershell -NoProfile -Command "Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force"`,
    { stdio: "inherit" },
  );
}

function findHeavyMixamo(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (/heavy_mixamo\.fbx$/i.test(name)) return full;
    try {
      if (statSync(full).isDirectory()) {
        const hit = findHeavyMixamo(full);
        if (hit) return hit;
      }
    } catch {
      /* skip */
    }
  }
  return null;
}

function stageHeavy() {
  const dest = join(GRUDGES_ROOT, "heavy/heavy.fbx");
  mkdirSync(pathDirname(dest), { recursive: true });
  for (const zipName of HEAVY_ZIPS) {
    const zipPath = join(DOCS, zipName);
    if (!existsSync(zipPath)) continue;
    const extractDir = join(TMP, "heavy-src");
    rmSync(extractDir, { recursive: true, force: true });
    expandZip(zipPath, extractDir);
    const src = findHeavyMixamo(extractDir);
    if (src) {
      copyFileSync(src, dest);
      console.log(`[stage-grudge6-characters] Heavy ← ${zipName}`);
      return;
    }
  }
  if (existsSync(dest)) {
    console.log("[stage-grudge6-characters] Heavy already staged");
    return;
  }
  console.warn("[stage-grudge6-characters] Heavy_mixamo.fbx not found in Documents zips");
}

function stageSquadFromCoreZip() {
  const coreZip = join(DOCS, "grudgecoreassetsmodels.zip");
  if (!existsSync(coreZip)) {
    console.warn("[stage-grudge6-characters] skip missing grudgecoreassetsmodels.zip");
    return;
  }
  const extractDir = join(TMP, "core");
  rmSync(extractDir, { recursive: true, force: true });
  expandZip(coreZip, extractDir);

  const splitSrc = join(extractDir, "attached_assets/vietnam_soldiers_split");
  if (!existsSync(splitSrc)) {
    console.warn("[stage-grudge6-characters] vietnam_soldiers_split missing in core zip");
    return;
  }

  let copied = 0;
  for (const entry of readdirSync(splitSrc)) {
    const m = entry.match(/^(Heavy|Light_2|Light|Medic|Scout|Tank)(?:_basecolor)?\.(png|obj|mtl)$/i);
    if (!m) continue;
    const matName = m[1];
    const id =
      matName === "Heavy"
        ? null
        : matName === "Light_2"
          ? "light-2"
          : matName.toLowerCase();
    if (!id || !SQUAD_IDS.includes(id)) continue;
    const folder = join(GRUDGES_ROOT, "squad", id);
    mkdirSync(folder, { recursive: true });
    const ext = m[2].toLowerCase();
    const destName =
      ext === "png"
        ? `${id}_basecolor.png`
        : ext === "obj"
          ? `${id}.obj`
          : `${id}.mtl`;
    copyFileSync(join(splitSrc, entry), join(folder, destName));
    copied++;
  }
  console.log(`[stage-grudge6-characters] squad skins → public/assets/grudges/squad/ (${copied} files)`);
}

function stageSquadFbxDropIns() {
  const squadRoot = join(GRUDGES_ROOT, "squad");
  if (!existsSync(squadRoot)) return;
  for (const id of SQUAD_IDS) {
    const folder = join(squadRoot, id);
    if (!existsSync(folder)) continue;
    for (const name of readdirSync(folder)) {
      if (!/\.fbx$/i.test(name)) continue;
      const canonical = join(folder, `${id}.fbx`);
      if (name.toLowerCase() === `${id}.fbx`) continue;
      copyFileSync(join(folder, name), canonical);
      console.log(`[stage-grudge6-characters] squad ${id} FBX ← ${name}`);
    }
  }
}

mkdirSync(TMP, { recursive: true });
stageHeavy();
stageSquadFromCoreZip();
stageSquadFbxDropIns();
rmSync(TMP, { recursive: true, force: true });
console.log("[stage-grudge6-characters] done");