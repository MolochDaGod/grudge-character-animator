// validate-glb-catalog — CI gate for the GLB asset pipeline. It validates the
// pipeline INPUTS are coherent (not the generated GLBs, which are gitignored and
// absent in a fresh checkout), so a fresh clone can always bake every race/class
// without missing inputs. Wired into root `pnpm run validate`.
//
// Checks:
//   1. SPEC_RACE_TO_KIT covers every EntityRaceId and maps to a real RaceId.
//   2. SPEC_CLASS_TO_PRESET covers every ClassId and maps to a real PresetId.
//   3. Each race's customizable FBX + body-atlas texture exist on disk.
//   4. Every baked clip referenced by any preset's anim pack (+ sprint) exists.
//   5. If glb-manifest.json is present, it isn't stale vs the GLBs on disk.
//
// Usage:
//   pnpm --filter @workspace/scripts run validate-glb-catalog
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  RACE_ASSETS,
  RACE_GEAR_PRESETS,
  RACE_IDS,
  PRESET_IDS,
  ANIM_PACK_CLIPS,
  SPRINT_CLIP,
} from "@workspace/character-kit";
import { ENTITY_CLASS_IDS, ENTITY_RACE_IDS } from "@workspace/game-content";
import { CHARACTER_VIEWER_PUBLIC, GLB_OUT_DIR, publicPath } from "./lib/glb/paths";
import { SPEC_CLASS_TO_PRESET, SPEC_RACE_TO_KIT } from "./lib/glb/specMap";

const errors: string[] = [];
const err = (msg: string) => errors.push(msg);

function bakedClipExists(rel: string): boolean {
  return existsSync(publicPath(`/anims/baked/${rel}.json`));
}

// 1 + 2: spec→kit map coverage (catches a new race/class added to game-content
// without a corresponding entry here — the documented seam would silently break).
for (const race of ENTITY_RACE_IDS) {
  const kit = SPEC_RACE_TO_KIT[race];
  if (!kit) err(`SPEC_RACE_TO_KIT is missing EntityRaceId "${race}"`);
  else if (!RACE_IDS.includes(kit)) err(`SPEC_RACE_TO_KIT["${race}"] = "${kit}" is not a valid RaceId`);
}
for (const cls of ENTITY_CLASS_IDS) {
  const preset = SPEC_CLASS_TO_PRESET[cls];
  if (!preset) err(`SPEC_CLASS_TO_PRESET is missing ClassId "${cls}"`);
  else if (!PRESET_IDS.includes(preset)) err(`SPEC_CLASS_TO_PRESET["${cls}"] = "${preset}" is not a valid PresetId`);
}

// 3: per-race FBX + texture on disk.
for (const race of RACE_IDS) {
  const asset = RACE_ASSETS[race];
  if (!existsSync(publicPath(asset.modelUrl))) err(`${race}: FBX missing — ${asset.modelUrl}`);
  if (!existsSync(publicPath(asset.textureUrl))) err(`${race}: texture missing — ${asset.textureUrl}`);
}

// 4: every baked clip the pipeline bakes into a GLB must exist.
const clipRels = new Set<string>();
for (const pack of Object.values(ANIM_PACK_CLIPS)) {
  clipRels.add(pack.idle);
  clipRels.add(pack.walk);
  clipRels.add(pack.run);
  clipRels.add(pack.attack);
}
clipRels.add(SPRINT_CLIP);
for (const rel of clipRels) {
  if (!bakedClipExists(rel)) err(`baked clip missing — /anims/baked/${rel}.json`);
}

// Sanity: every race has at least the presets it's expected to expose.
for (const race of RACE_IDS) {
  const presets = RACE_GEAR_PRESETS[race];
  if (!presets || presets.length === 0) err(`${race}: RACE_GEAR_PRESETS has no presets`);
}

// 5: optional staleness check — only when GLBs have actually been generated.
const manifestPath = join(GLB_OUT_DIR, "glb-manifest.json");
if (existsSync(manifestPath)) {
  const onDisk: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (name.toLowerCase().endsWith(".glb")) {
        onDisk.push(relative(CHARACTER_VIEWER_PUBLIC, full).split("\\").join("/"));
      }
    }
  };
  walk(GLB_OUT_DIR);
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as {
    entries: { url: string }[];
  };
  const listed = new Set(manifest.entries.map((e) => e.url));
  const present = new Set(onDisk);
  for (const url of onDisk) {
    if (!listed.has(url)) err(`glb-manifest.json is stale — ${url} on disk but not listed (re-run extract-glb-manifest)`);
  }
  for (const e of manifest.entries) {
    if (!present.has(e.url)) err(`glb-manifest.json is stale — ${e.url} listed but missing on disk (re-run extract-glb-manifest)`);
  }
}

if (errors.length > 0) {
  console.error(`validate-glb-catalog: ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log(
  `✓ validate-glb-catalog: ${ENTITY_RACE_IDS.length} spec races + ${ENTITY_CLASS_IDS.length} classes mapped; ` +
    `${RACE_IDS.length} race FBX/textures + ${clipRels.size} baked clips present.`,
);
