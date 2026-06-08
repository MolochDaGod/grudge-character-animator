// export-race-base — the per-race base GLB of the hybrid pipeline. The bare
// (unarmed) body + unified skeleton + body-atlas texture, with NO animation
// clips (those live in the shared anim-bank). One reusable base per race that
// gear-part GLBs attach to and the anim-bank drives.
//
// Usage:
//   pnpm --filter @workspace/scripts run export-race-base                 # all races
//   pnpm --filter @workspace/scripts run export-race-base -- --race orcs  # one race
//   ... --format webp --meshopt --inspect
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  RACE_ASSETS,
  RACE_IDS,
  getPreset,
  type RaceId,
} from "@workspace/character-kit";
import { parseScriptArgs } from "./lib/glb/args";
import { composeCharacter } from "./lib/glb/compose";
import { exportCharacterGlb, inspectGlb, type TextureFormat } from "./lib/glb/export";
import { GLB_OUT_DIR, publicPath } from "./lib/glb/paths";

const { values } = parseScriptArgs({
  race: { type: "string" },
  format: { type: "string", default: "png" },
  meshopt: { type: "boolean", default: false },
  inspect: { type: "boolean", default: false },
});

function fail(msg: string): never {
  console.error(`export-race-base: ${msg}`);
  process.exit(1);
}

async function exportOne(race: RaceId, format: TextureFormat): Promise<void> {
  // The "unarmed" preset is the bare base body (head/body/arms/legs, no weapon).
  const preset = getPreset(race, "unarmed");
  const { group } = composeCharacter(race, preset.visibleMeshes);
  const glb = await exportCharacterGlb(group, [], {
    texturePath: publicPath(RACE_ASSETS[race].textureUrl),
    textureFormat: format,
    meshopt: values.meshopt,
  });
  const outDir = join(GLB_OUT_DIR, "bases");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, `${race}.glb`);
  writeFileSync(outPath, glb);
  console.log(`✓ ${outPath} (${(glb.byteLength / 1024).toFixed(0)} KB)`);
  if (values.inspect) console.log("  stats:", JSON.stringify(await inspectGlb(glb)));
}

async function main(): Promise<void> {
  const format = values.format as TextureFormat;
  if (format !== "png" && format !== "webp") fail(`--format must be png|webp (got "${format}")`);

  const races: RaceId[] = values.race ? [values.race as RaceId] : RACE_IDS;
  for (const race of races) {
    if (!RACE_IDS.includes(race)) fail(`unknown --race "${race}" (one of: ${RACE_IDS.join(", ")})`);
  }
  for (const race of races) await exportOne(race, format);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
