/**
 * Rebuild manifest.json for each race folder from existing .webm files.
 */
import fs from "node:fs";
import path from "node:path";
import { RACE_META } from "./race-meta.mjs";

const GLB_ROOT = process.env.GLB_ROOT
  ?? "C:/Users/david/Downloads/grudge6-baked-characters";
const PREVIEWS = path.join(GLB_ROOT, "previews");

const races = Object.entries(RACE_META);
const index = { generatedAt: new Date().toISOString(), races: [] };

for (const [raceId, meta] of races) {
  const dir = path.join(PREVIEWS, meta.folder);
  if (!fs.existsSync(dir)) continue;
  const videos = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".webm") || f.endsWith(".mp4"))
    .sort()
    .map((f) => `previews/${meta.folder}/${f}`.replace(/\\/g, "/"));

  const manifest = {
    generatedAt: new Date().toISOString(),
    race: raceId,
    faction: meta.faction,
    durationSec: 10,
    fps: 30,
    videos,
  };
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest, null, 2));
  index.races.push({
    raceId,
    folder: meta.folder,
    label: meta.label,
    faction: meta.faction,
    videoCount: videos.length,
    manifest: `previews/${meta.folder}/manifest.json`,
    videos,
  });
  console.log(`${meta.label}: ${videos.length} videos`);
}

fs.writeFileSync(path.join(PREVIEWS, "index.json"), JSON.stringify(index, null, 2));
console.log(`\nWrote previews/index.json (${index.races.length} races)`);