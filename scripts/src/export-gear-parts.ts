// export-gear-parts — the attachable gear pieces of the hybrid pipeline. Each
// distinct mesh referenced by any of a race's gear presets (armour variants,
// shoulderpads, weapons, shields, extras) is exported as its OWN GLB carrying
// only the bones its skin binds to. Parts are untextured by default — the
// runtime applies the shared race base atlas after attaching to a base GLB
// (pass --texture to embed it per part).
//
// The race FBX is parsed ONCE and mesh visibility is toggled per part, so the
// whole race's gear set is one load.
//
// Usage:
//   pnpm --filter @workspace/scripts run export-gear-parts                  # all races
//   pnpm --filter @workspace/scripts run export-gear-parts -- --race orcs   # one race
//   ... --texture --format webp --inspect
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  RACE_ASSETS,
  RACE_GEAR_PRESETS,
  RACE_IDS,
  applyGearPreset,
  type RaceId,
} from "@workspace/character-kit";
import { parseScriptArgs } from "./lib/glb/args";
import { composeCharacter } from "./lib/glb/compose";
import { exportCharacterGlb, type TextureFormat } from "./lib/glb/export";
import { GLB_OUT_DIR, publicPath } from "./lib/glb/paths";

const { values } = parseScriptArgs({
  race: { type: "string" },
  texture: { type: "boolean", default: false },
  format: { type: "string", default: "png" },
  inspect: { type: "boolean", default: false },
});

function fail(msg: string): never {
  console.error(`export-gear-parts: ${msg}`);
  process.exit(1);
}

// Every distinct mesh across all of a race's presets (deduped, stable order).
function gearMeshesFor(race: RaceId): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const preset of RACE_GEAR_PRESETS[race]) {
    for (const mesh of preset.visibleMeshes) {
      if (!seen.has(mesh)) {
        seen.add(mesh);
        out.push(mesh);
      }
    }
  }
  return out;
}

// Filesystem-safe filename for a mesh id (they are already simple, but be safe).
function safeName(mesh: string): string {
  return mesh.replace(/[^a-zA-Z0-9_-]/g, "_");
}

async function exportRace(race: RaceId, format: TextureFormat): Promise<void> {
  const meshes = gearMeshesFor(race);
  // Parse + normalize the FBX once; reuse the same group, toggling visibility.
  const { group } = composeCharacter(race, []);
  const texturePath = values.texture ? publicPath(RACE_ASSETS[race].textureUrl) : null;
  const outDir = join(GLB_OUT_DIR, "gear", race);
  mkdirSync(outDir, { recursive: true });

  for (const mesh of meshes) {
    applyGearPreset(group, [mesh]); // show only this part
    const glb = await exportCharacterGlb(group, [], {
      texturePath,
      textureFormat: format,
    });
    const outPath = join(outDir, `${safeName(mesh)}.glb`);
    writeFileSync(outPath, glb);
    console.log(`✓ ${outPath} (${(glb.byteLength / 1024).toFixed(0)} KB)`);
  }
  console.log(`  ${race}: ${meshes.length} parts`);
}

async function main(): Promise<void> {
  const format = values.format as TextureFormat;
  if (format !== "png" && format !== "webp") fail(`--format must be png|webp (got "${format}")`);

  const races: RaceId[] = values.race ? [values.race as RaceId] : RACE_IDS;
  for (const race of races) {
    if (!RACE_IDS.includes(race)) fail(`unknown --race "${race}" (one of: ${RACE_IDS.join(", ")})`);
  }
  for (const race of races) await exportRace(race, format);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
