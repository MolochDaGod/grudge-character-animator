/**
 * Bake Warlords era playground from D:\Games\Models\scene (2).glb.
 *
 * Output (always):
 *   public/assets/world/airship/warlords_era_manifest.json  (JSON pointer only)
 *   bake-out/warlords_era_scene.glb   (full binary — R2 CDN; NOT Pages; NOT GrudgeBuilder)
 *
 * Storage law:
 *   Fat GLB → Cloudflare R2 (grudge-assets) → assets.grudge-studio.com
 *   Player/roster → Railway only
 *   Do NOT copy into GrudgeBuilder client public/ or Vercel client bundles
 *
 *   node scripts/bake-warlords-era-scene.mjs
 *   node scripts/bake-warlords-era-scene.mjs --upload
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { spawnSync } from "child_process";
import { NodeIO } from "@gltf-transform/core";
import {
  KHRMeshQuantization,
  EXTTextureWebP,
  EXTMeshoptCompression,
  KHRDracoMeshCompression,
  KHRMaterialsTransmission,
  KHRMaterialsVolume,
  KHRMaterialsIOR,
  KHRMaterialsSpecular,
  KHRLightsPunctual,
} from "@gltf-transform/extensions";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "public/assets/world/airship");
const BAKE_OUT = path.join(ROOT, "bake-out");
const PROJECT = "D:/Games/Models/project (2).json";
const GLB_CANDIDATES = [
  "D:/Games/Models/scene (2).glb",
  "D:/Games/Models/scene (1).glb",
];
const CDN_KEY = "assets/world/airship/warlords_era_scene.glb";
const CDN_URL = `https://assets.grudge-studio.com/${CDN_KEY}`;
const PAGES_MAX = 25 * 1024 * 1024;
const doUpload = process.argv.includes("--upload");

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(BAKE_OUT, { recursive: true });

const srcGlb = GLB_CANDIDATES.find((p) => fs.existsSync(p));
if (!srcGlb) throw new Error("No scene GLB found under D:/Games/Models");
if (!fs.existsSync(PROJECT)) throw new Error(`Missing ${PROJECT}`);

const srcSize = fs.statSync(srcGlb).size;
console.log("source GLB", srcGlb, srcSize);

function inventoryGlb(buf) {
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString("utf8"));
  const nodes = (json.nodes || []).map((n) => n.name).filter(Boolean);
  const pick = (re) => nodes.filter((n) => re.test(n));
  return {
    nodes: nodes.length,
    meshes: (json.meshes || []).length,
    skins: (json.skins || []).length,
    anims: (json.animations || []).map((a) => a.name),
    water: pick(/acqua|water|ocean/i),
    sand: pick(/sabbia|sand/i),
    islands: pick(/isola|island/i),
    palms: pick(/palma|tree|palm/i).length,
    deckAnchors: pick(/Cube063_65|Cube029_30|Cube012_8|Cube001_9|Cube011_7|Cube005_2/),
    pirates: pick(/^char1_/),
    boats: pick(/barca/i),
  };
}

const srcBuf = fs.readFileSync(srcGlb);
const inv = inventoryGlb(srcBuf);
console.log("inventory", {
  nodes: inv.nodes,
  meshes: inv.meshes,
  skins: inv.skins,
  water: inv.water,
  islands: inv.islands,
  palms: inv.palms,
  pirates: inv.pirates,
  deckAnchors: inv.deckAnchors,
});

const outFull = path.join(BAKE_OUT, "warlords_era_scene.glb");
let bakeBytes = srcSize;
let bakeNote = "raw-copy";

// Prefer identity copy (preserves embedded pirates + WebP). Optional transform
// only when it does not collapse the graph (old prune produced 1.5MB opener stub).
try {
  const io = new NodeIO().registerExtensions([
    KHRMeshQuantization,
    EXTTextureWebP,
    EXTMeshoptCompression,
    KHRDracoMeshCompression,
    KHRMaterialsTransmission,
    KHRMaterialsVolume,
    KHRMaterialsIOR,
    KHRMaterialsSpecular,
    KHRLightsPunctual,
  ]);
  const doc = await io.read(srcGlb);
  const root = doc.getRoot();
  const nodeCount = root.listNodes().length;
  if (nodeCount < 500) {
    throw new Error(`transform collapsed graph (${nodeCount} nodes) — refuse write`);
  }
  // No prune/dedup that strips islands — write as-read with extensions intact.
  await io.write(outFull, doc);
  bakeBytes = fs.statSync(outFull).size;
  bakeNote = "gltf-transform-passthrough";
  console.log("wrote passthrough", outFull, bakeBytes);
} catch (e) {
  console.warn("transform skip:", e.message || e);
  fs.copyFileSync(srcGlb, outFull);
  bakeBytes = fs.statSync(outFull).size;
  bakeNote = "raw-copy-fallback";
  console.log("wrote raw copy", outFull, bakeBytes);
}

const outInv = inventoryGlb(fs.readFileSync(outFull));
if (outInv.nodes < 500 || outInv.pirates.length < 3) {
  console.warn(
    "WARN: bake inventory looks thin — expected full scene(2) with 3 char1_* pirates",
    outInv,
  );
}

// Never overwrite Pages opener stub with 95MB — keep thin local alias only if small.
const pagesGlb = path.join(OUT_DIR, "warlords_era_scene.glb");
const pagesAlias = path.join(OUT_DIR, "warlords_crew_scene.glb");
const pagesSafe =
  bakeBytes <= PAGES_MAX
    ? outFull
    : path.join(OUT_DIR, "opener-scene.glb"); // keep existing thin fallback on Pages

if (bakeBytes <= PAGES_MAX) {
  fs.copyFileSync(outFull, pagesGlb);
  fs.copyFileSync(outFull, pagesAlias);
  console.log("Pages-local bake OK", bakeBytes);
} else {
  console.log(
    `bake ${bakeBytes} > Pages ${PAGES_MAX} — leave thin Pages stub; CDN is SSOT`,
  );
  // Do not clobber working opener-sized stub if present and small
  if (fs.existsSync(pagesGlb) && fs.statSync(pagesGlb).size < 5_000_000) {
    console.log("keeping existing thin Pages warlords_era_scene.glb as emergency fallback");
  }
}

const proj = JSON.parse(fs.readFileSync(PROJECT, "utf8"));
const man = {
  version: 2,
  era: "warlords",
  title: "The Grudge",
  playground: true,
  source: {
    glb: path.basename(srcGlb),
    project: "project (2).json",
    projectBytes: fs.statSync(PROJECT).size,
    sourceBytes: srcSize,
    bakeBytes,
    bakeNote,
    pirateLords: {
      embedded: inv.pirates,
      fallbackPipeline: "meshy-toon",
      assets: "/assets/world/pirate-lords/toon/",
    },
  },
  camera: proj.camera,
  controls: proj.controls,
  backgroundType: proj.backgroundType,
  projectRenderer: proj.project,
  /** Prefer CDN full bake; Pages thin stub is last-resort only */
  envUrl: CDN_URL,
  envUrlPagesFallback: "/assets/world/airship/warlords_era_scene.glb",
  envUrlAlias: "/assets/world/airship/warlords_crew_scene.glb",
  layers: {
    environment: 0,
    colliders: 1,
    characters: 2,
    vfx: 3,
    uiHelpers: 4,
  },
  worldLayers: {
    water: inv.water,
    sand: inv.sand,
    islands: inv.islands,
    palmCount: inv.palms,
    boats: inv.boats,
    embeddedPirates: inv.pirates,
  },
  deckMeshes: {
    wheel: "Cube063_65",
    stairsA: "Cube012_8",
    stairsB: "Cube001_9",
    deckToWheel: "Cube029_30",
    stairsMid: "Cube011_7",
    captainEntry: "Cube005_2",
  },
  slotOrder: ["wheel", "deckToWheel", "stairsMid", "captainEntry"],
  systems: [
    "env_load_cdn",
    "deck_anchors",
    "bvh_colliders",
    "water_island_samplers",
    "fan_motion_only",
    "four_slots",
    "crew_loco",
    "pirate_lords_or_embedded",
    "deck_path_ai",
    "talk_e",
    "leave_ship_jump",
    "cape_parachute",
    "harvestables_palms",
    "boar_practice",
    "foot_ik",
    "drone_camera",
    "combat_hud",
  ],
  quality: {
    maxPagesBytes: PAGES_MAX,
    siHumanM: 1.8,
    pirateLordM: 2.0,
    hostFatOnCdn: bakeBytes > PAGES_MAX,
  },
  cdn: {
    key: CDN_KEY,
    url: CDN_URL,
    localBake: "bake-out/warlords_era_scene.glb",
  },
};

fs.writeFileSync(
  path.join(OUT_DIR, "warlords_era_manifest.json"),
  JSON.stringify(man, null, 2),
);
console.log("manifest ok", path.join(OUT_DIR, "warlords_era_manifest.json"));

if (doUpload) {
  const args = [
    "r2",
    "object",
    "put",
    CDN_KEY,
    "--file",
    outFull,
    "--remote",
    "--content-type",
    "model/gltf-binary",
  ];
  console.log("wrangler", args.join(" "));
  const r = spawnSync("npx", ["wrangler", ...args], {
    cwd: ROOT,
    stdio: "inherit",
    shell: true,
  });
  if (r.status !== 0) {
    console.error("R2 upload failed — put bake-out file manually to", CDN_URL);
    process.exitCode = 1;
  } else {
    console.log("uploaded", CDN_URL);
  }
} else {
  console.log("skip upload (pass --upload). Local full bake:", outFull);
  console.log("CDN target:", CDN_URL);
}
