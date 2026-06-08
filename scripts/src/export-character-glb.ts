// export-character-glb — flatten a single GRUDGE character (a spec OR an explicit
// race/preset) into ONE standalone, self-contained GLB: posed/normalized
// geometry + unified skeleton + the preset's baked locomotion/attack clips +
// the body-atlas texture. This is the on-demand "flatten a spec → one GLB" step
// of the hybrid pipeline.
//
// Usage:
//   pnpm --filter @workspace/scripts run export-character-glb
//   pnpm --filter @workspace/scripts run export-character-glb -- --race barbarians --preset knight
//   pnpm --filter @workspace/scripts run export-character-glb -- --spec-race orc --spec-class warrior
//   ... --format webp --meshopt --inspect
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  getPreset,
  PRESET_IDS,
  RACE_IDS,
  type PresetId,
  type RaceId,
} from "@workspace/character-kit";
import { makeEntitySpec, specGrudgeId, type EntityRaceId } from "@workspace/game-content";
import type { ClassId } from "@workspace/game-content";
import { parseScriptArgs } from "./lib/glb/args";
import { composeCharacter, loadBakedClipFromDisk } from "./lib/glb/compose";
import { exportCharacterGlb, inspectGlb, type TextureFormat } from "./lib/glb/export";
import { GLB_OUT_DIR } from "./lib/glb/paths";
import { resolveBuild, resolveBuildFromSpec, SPEC_CLASS_TO_PRESET, SPEC_RACE_TO_KIT } from "./lib/glb/specMap";

const { values } = parseScriptArgs({
  race: { type: "string" },
  preset: { type: "string" },
  "spec-race": { type: "string" },
  "spec-class": { type: "string" },
  format: { type: "string", default: "png" },
  meshopt: { type: "boolean", default: false },
  inspect: { type: "boolean", default: false },
  out: { type: "string" },
});

function fail(msg: string): never {
  console.error(`export-character-glb: ${msg}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const format = values.format as TextureFormat;
  if (format !== "png" && format !== "webp") fail(`--format must be png|webp (got "${format}")`);

  // Resolve the build: spec (race+class) takes precedence, else race+preset,
  // else a sensible default sample (barbarians/knight) so a bare run produces
  // output for verification.
  let build;
  let id: string;
  if (values["spec-race"] || values["spec-class"]) {
    const specRace = (values["spec-race"] ?? "barbarian") as EntityRaceId;
    const specClass = (values["spec-class"] ?? "warrior") as ClassId;
    if (!(specRace in SPEC_RACE_TO_KIT)) fail(`unknown --spec-race "${specRace}"`);
    if (!(specClass in SPEC_CLASS_TO_PRESET)) fail(`unknown --spec-class "${specClass}"`);
    const spec = makeEntitySpec({ race: specRace, class: specClass });
    build = resolveBuildFromSpec(spec);
    id = specGrudgeId(spec);
  } else {
    const race = (values.race ?? "barbarians") as RaceId;
    const preset = (values.preset ?? "knight") as PresetId;
    if (!RACE_IDS.includes(race)) fail(`unknown --race "${race}" (one of: ${RACE_IDS.join(", ")})`);
    if (!PRESET_IDS.includes(preset)) fail(`unknown --preset "${preset}" (one of: ${PRESET_IDS.join(", ")})`);
    build = resolveBuild(race, getPreset(race, preset));
    id = `${race}_${preset}`;
  }

  const { group } = composeCharacter(build.race, build.preset.visibleMeshes);
  const clips = build.clipPaths.map((c) => loadBakedClipFromDisk(c.rel, c.name));
  const glb = await exportCharacterGlb(group, clips, {
    texturePath: build.texturePath,
    textureFormat: format,
    meshopt: values.meshopt,
  });

  const outDir = join(GLB_OUT_DIR, "characters");
  mkdirSync(outDir, { recursive: true });
  const outPath = values.out ?? join(outDir, `${id}.glb`);
  writeFileSync(outPath, glb);
  console.log(`✓ ${outPath} (${(glb.byteLength / 1024).toFixed(0)} KB)`);

  if (values.inspect) {
    const stats = await inspectGlb(glb);
    console.log("  stats:", JSON.stringify(stats));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
