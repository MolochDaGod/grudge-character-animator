/**
 * Batch-export all 24 canonical hero prefabs as self-contained GLBs with
 * per-hero visibleMeshes (from prefabVisuals) + baked Bip001 clips.
 *
 *   pnpm --filter @workspace/scripts run export-hero-prefabs
 *   pnpm --filter @workspace/scripts run export-hero-prefabs -- --out "C:/Users/david/Downloads/grudge6-baked-characters"
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { GearPreset } from "@workspace/character-kit";
import { RACE_ASSETS } from "@workspace/character-kit";
import { PREFABS, prefabVisual, type PrefabCharacter } from "@workspace/game-content";
import { locoBakedSetForPack, asAnimPackId } from "@workspace/game-content";
import { parseScriptArgs } from "./lib/glb/args";
import { controllerManifest, wiredClipRels } from "./lib/glb/clips";
import { composeCharacter, loadBakedClipFromDisk } from "./lib/glb/compose";
import { exportCharacterGlb, type TextureFormat } from "./lib/glb/export";
import { CHARACTER_VIEWER_PUBLIC, GLB_OUT_DIR } from "./lib/glb/paths";
import { SPEC_RACE_TO_KIT } from "./lib/glb/specMap";

const { values } = parseScriptArgs({
  format: { type: "string", default: "png" },
  meshopt: { type: "boolean", default: false },
  out: { type: "string" },
});

function fail(msg: string): never {
  console.error(`export-hero-prefabs: ${msg}`);
  process.exit(1);
}

function gearPresetForPrefab(p: PrefabCharacter): GearPreset {
  const vis = prefabVisual(p);
  return {
    id: "warrior",
    label: p.name,
    description: p.title,
    color: "#ffffff",
    animPack: vis.animPack,
    visibleMeshes: vis.visibleMeshes,
  };
}

async function exportHero(p: PrefabCharacter, format: TextureFormat, outRoot: string): Promise<void> {
  const race = SPEC_RACE_TO_KIT[p.raceId];
  const preset = gearPresetForPrefab(p);
  const { group } = composeCharacter(race, preset.visibleMeshes);
  const wired = wiredClipRels(preset);
  const clips = wired
    .map((c) => {
      try {
        return loadBakedClipFromDisk(c.rel, c.name);
      } catch (err) {
        console.warn(`  ! ${p.id} skip clip ${c.rel}: ${(err as Error).message}`);
        return null;
      }
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  const glb = await exportCharacterGlb(group, clips, {
    texturePath: join(CHARACTER_VIEWER_PUBLIC, RACE_ASSETS[race].textureUrl.replace(/^\/+/, "")),
    textureFormat: format,
    meshopt: values.meshopt,
  });

  const prefabDir = join(outRoot, "prefabs");
  const manifestDir = join(outRoot, "manifests", "prefabs");
  mkdirSync(prefabDir, { recursive: true });
  mkdirSync(manifestDir, { recursive: true });

  writeFileSync(join(prefabDir, `${p.id}.glb`), glb);
  writeFileSync(
    join(manifestDir, `${p.id}.controller.json`),
    JSON.stringify(
      {
        id: p.id,
        prefabId: p.id,
        race,
        raceId: p.raceId,
        classId: p.classId,
        name: p.name,
        title: p.title,
        apiWeapon: p.apiWeapon,
        offhand: p.offhand,
        animPack: preset.animPack,
        skinTint: prefabVisual(p).skinTint,
        visibleMeshes: preset.visibleMeshes,
        glb: `prefabs/${p.id}.glb`,
        controller: controllerManifest(preset),
        animationDirector: {
          profile: "baked-bip001",
          loco: locoBakedSetForPack(asAnimPackId(preset.animPack)),
        },
        exportedClips: clips.map((c) => c.name),
      },
      null,
      2,
    ),
  );

  console.log(`✓ ${p.id}.glb — ${clips.length} clips (${(glb.byteLength / 1024).toFixed(0)} KB)`);
}

async function main(): Promise<void> {
  const format = values.format as TextureFormat;
  if (format !== "png" && format !== "webp") fail(`--format must be png|webp (got "${format}")`);

  const outRoot = values.out ?? GLB_OUT_DIR;
  mkdirSync(outRoot, { recursive: true });

  console.log(`export-hero-prefabs: ${PREFABS.length} canonical heroes → ${outRoot}/prefabs/`);
  for (const p of PREFABS) {
    await exportHero(p, format, outRoot);
  }

  const index = {
    generatedAt: new Date().toISOString(),
    kind: "hero-prefabs",
    count: PREFABS.length,
    prefabs: PREFABS.map((p) => ({
      id: p.id,
      name: p.name,
      raceId: p.raceId,
      classId: p.classId,
      glb: `prefabs/${p.id}.glb`,
      manifest: `manifests/prefabs/${p.id}.controller.json`,
    })),
  };
  writeFileSync(join(outRoot, "prefabs-index.json"), JSON.stringify(index, null, 2));
  console.log(`✓ prefabs-index.json (${PREFABS.length} heroes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});