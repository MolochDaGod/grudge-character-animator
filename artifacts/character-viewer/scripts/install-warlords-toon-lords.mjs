/**
 * Install Meshy toon pirate lords + refresh scene (2).glb into public assets.
 *
 * Sources:
 *   D:\Games\Models\racalvintoon.zip
 *   D:\Games\Models\cptjohnwaynetoon.zip
 *   D:\Games\Models\scourgefaithtoon.zip
 *   D:\Games\Models\scene (2).glb
 *
 * Usage (from character-viewer):
 *   node scripts/install-warlords-toon-lords.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { execSync } from "child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MODELS = "D:/Games/Models";
const OUT_TOON = path.join(ROOT, "public/assets/world/pirate-lords/toon");
const OUT_AIR = path.join(ROOT, "public/assets/world/airship");
const EXTRACT = path.join(MODELS, "_toon_extract");

fs.mkdirSync(OUT_TOON, { recursive: true });
fs.mkdirSync(OUT_AIR, { recursive: true });

const packs = [
  {
    zip: "racalvintoon.zip",
    key: "racalvin",
    folder: "Meshy_AI_King_of_Pirates_biped",
  },
  {
    zip: "cptjohnwaynetoon.zip",
    key: "johnwayne",
    folder: "Meshy_AI_Gadgeteer_Pathfinder_biped",
  },
  {
    zip: "scourgefaithtoon.zip",
    key: "scourge",
    folder: "Meshy_AI_Crimson_Warbrute_biped",
  },
];

const roles = {
  character: "Character_output.glb",
  walk: "Animation_Walking_withSkin.glb",
  run: "Animation_Running_withSkin.glb",
};

const idleCandidates = {
  racalvin: [
    "Animation_Idle_Turn_Left_withSkin.glb",
    "Animation_Swim_Idle_withSkin.glb",
  ],
  johnwayne: [
    "Animation_Sit_and_Doze_Off_withSkin.glb",
    "Animation_Arise_withSkin.glb",
  ],
  scourge: [
    "Animation_Cheer_with_Both_Hands_1_withSkin.glb",
    "Animation_Arise_withSkin.glb",
  ],
};

function findFile(dir, suffix) {
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir);
  const hit = files.find((f) => f.endsWith(suffix) || f === suffix);
  return hit ? path.join(dir, hit) : null;
}

for (const p of packs) {
  const zipPath = path.join(MODELS, p.zip);
  if (!fs.existsSync(zipPath)) {
    console.warn("missing zip", zipPath);
    continue;
  }
  const dest = path.join(EXTRACT, p.key);
  if (!fs.existsSync(path.join(dest, p.folder))) {
    fs.mkdirSync(dest, { recursive: true });
    console.log("extract", p.zip);
    execSync(
      `powershell -NoProfile -Command "Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${dest.replace(/'/g, "''")}' -Force"`,
      { stdio: "inherit" },
    );
  }
  const packDir = path.join(dest, p.folder);
  const character = findFile(packDir, roles.character);
  const walk = findFile(packDir, roles.walk);
  const run = findFile(packDir, roles.run);
  let idle = null;
  for (const c of idleCandidates[p.key] || []) {
    idle = findFile(packDir, c);
    if (idle) break;
  }
  if (!idle) idle = walk;
  const map = { character, idle, walk, run };
  for (const [role, src] of Object.entries(map)) {
    if (!src) {
      console.warn("missing", p.key, role);
      continue;
    }
    const out = path.join(OUT_TOON, `${p.key}-${role}.glb`);
    fs.copyFileSync(src, out);
    console.log("wrote", path.basename(out), fs.statSync(out).size);
  }
}

const scene = path.join(MODELS, "scene (2).glb");
if (fs.existsSync(scene)) {
  for (const name of ["warlords_era_scene.glb", "warlords_crew_scene.glb"]) {
    const out = path.join(OUT_AIR, name);
    fs.copyFileSync(scene, out);
    console.log("scene", name, fs.statSync(out).size);
  }
} else {
  console.warn("missing scene (2).glb");
}

const legacy = [
  "racalvin-king.glb",
  "scourge.glb",
  "scourge-rigged.glb",
  "captain-john-wayne.glb",
  "captain-john-wayne-rigged.glb",
];
const pl = path.join(ROOT, "public/assets/world/pirate-lords");
for (const f of legacy) {
  const fp = path.join(pl, f);
  if (fs.existsSync(fp)) {
    fs.unlinkSync(fp);
    console.log("removed legacy", f);
  }
}

console.log("done — toon lords + scene (2).glb installed");
