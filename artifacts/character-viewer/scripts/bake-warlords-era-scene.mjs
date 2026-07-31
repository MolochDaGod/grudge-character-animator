/**
 * Bake Warlords era 4-slot scene from D:\Games\Models project SSOT.
 *   project (2).json → camera/controls/renderer metadata
 *   scene (2).glb    → mesh binary (same islands pack as project)
 *
 * Output:
 *   public/assets/world/airship/warlords_era_scene.glb
 *   public/assets/world/airship/warlords_crew_scene.glb (alias)
 *   public/assets/world/airship/warlords_era_manifest.json
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { NodeIO } from "@gltf-transform/core";
import { dedup, prune } from "@gltf-transform/functions";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT_DIR = path.join(ROOT, "public/assets/world/airship");
const PROJECT = "D:/Games/Models/project (2).json";
const GLB_CANDIDATES = [
  "D:/Games/Models/scene (2).glb",
  "D:/Games/Models/scene (1).glb",
];

fs.mkdirSync(OUT_DIR, { recursive: true });

const srcGlb = GLB_CANDIDATES.find((p) => fs.existsSync(p));
if (!srcGlb) throw new Error("No scene GLB found under D:/Games/Models");
if (!fs.existsSync(PROJECT)) throw new Error(`Missing ${PROJECT}`);

console.log("source GLB", srcGlb, fs.statSync(srcGlb).size);

const io = new NodeIO();
const doc = await io.read(srcGlb);
const root = doc.getRoot();
console.log(
  "meshes",
  root.listMeshes().length,
  "nodes",
  root.listNodes().length,
);

const names = root.listNodes().map((n) => n.getName()).filter(Boolean);
console.log(
  "anchor-like",
  names.filter((n) => /cube0(63|29|12|11|05|01)/i.test(n)).slice(0, 20),
);

try {
  await doc.transform(dedup(), prune());
} catch (e) {
  console.warn("optimize warn", e.message);
}

const outGlb = path.join(OUT_DIR, "warlords_era_scene.glb");
await io.write(outGlb, doc);
console.log("wrote", outGlb, fs.statSync(outGlb).size);
fs.copyFileSync(outGlb, path.join(OUT_DIR, "warlords_crew_scene.glb"));

const proj = JSON.parse(fs.readFileSync(PROJECT, "utf8"));
const man = {
  version: 1,
  era: "warlords",
  title: "The Grudge",
  source: {
    glb: path.basename(srcGlb),
    project: "project (2).json",
    projectBytes: fs.statSync(PROJECT).size,
  },
  camera: proj.camera,
  controls: proj.controls,
  backgroundType: proj.backgroundType,
  projectRenderer: proj.project,
  envUrl: "/assets/world/airship/warlords_era_scene.glb",
  envUrlAlias: "/assets/world/airship/warlords_crew_scene.glb",
  deckMeshes: {
    wheel: "Cube063_65",
    stairsA: "Cube012_8",
    stairsB: "Cube001_9",
    deckToWheel: "Cube029_30",
    stairsMid: "Cube011_7",
    captainEntry: "Cube005_2",
  },
  layers: {
    environment: 0,
    colliders: 1,
    characters: 2,
    vfx: 3,
    uiHelpers: 4,
  },
  slotOrder: ["wheel", "deckToWheel", "stairsMid", "captainEntry"],
  systems: [
    "env_load",
    "deck_anchors",
    "bvh_colliders",
    "fan_motion_only",
    "four_slots",
    "crew_loco",
    "foot_ik",
    "drone_camera",
    "combat_hud",
  ],
  quality: {
    maxPagesBytes: 25 * 1024 * 1024,
    siHumanM: 1.8,
    pirateLordM: 2.0,
  },
};
fs.writeFileSync(
  path.join(OUT_DIR, "warlords_era_manifest.json"),
  JSON.stringify(man, null, 2),
);
console.log("manifest ok", path.join(OUT_DIR, "warlords_era_manifest.json"));
