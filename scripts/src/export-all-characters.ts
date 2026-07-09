/**
 * Batch-export every GRUDGE6 race × gear preset as a self-contained GLB with
 * embedded baked Bip001 clips + body atlas + controller manifest. Also exports
 * the shared anim-bank and copies starter worge forms beside the characters.
 *
 *   pnpm --filter @workspace/scripts run sync-r2-for-export
 *   pnpm --filter @workspace/scripts run export-all-characters
 */
import { copyFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import {
  RACE_ASSETS,
  RACE_GEAR_PRESETS,
  RACE_IDS,
  type PresetId,
  type RaceId,
} from "@workspace/character-kit";
import { locoBakedSetForPack, asAnimPackId } from "@workspace/game-content";
import { parseScriptArgs } from "./lib/glb/args";
import { allBankClipRels, controllerManifest, wiredClipRels } from "./lib/glb/clips";
import { composeCharacter, loadBakedClipFromDisk } from "./lib/glb/compose";
import { exportCharacterGlb, inspectGlb, type TextureFormat } from "./lib/glb/export";
import { CHARACTER_VIEWER_PUBLIC, GLB_OUT_DIR } from "./lib/glb/paths";

const { values } = parseScriptArgs({
  format: { type: "string", default: "png" },
  meshopt: { type: "boolean", default: false },
  inspect: { type: "boolean", default: false },
  out: { type: "string" },
});

const STARTER_FORMS = ["bear", "boar", "goat"] as const;

function fail(msg: string): never {
  console.error(`export-all-characters: ${msg}`);
  process.exit(1);
}

async function exportPreset(
  race: RaceId,
  presetId: PresetId,
  format: TextureFormat,
  outRoot: string,
): Promise<void> {
  const preset = RACE_GEAR_PRESETS[race].find((p) => p.id === presetId)!;
  const { group } = composeCharacter(race, preset.visibleMeshes);
  const wired = wiredClipRels(preset);
  const clips = wired.map((c) => {
    try {
      return loadBakedClipFromDisk(c.rel, c.name);
    } catch (err) {
      console.warn(`  ! skip clip ${c.rel}: ${(err as Error).message}`);
      return null;
    }
  }).filter((c): c is NonNullable<typeof c> => c !== null);

  const glb = await exportCharacterGlb(group, clips, {
    texturePath: join(CHARACTER_VIEWER_PUBLIC, RACE_ASSETS[race].textureUrl.replace(/^\/+/, "")),
    textureFormat: format,
    meshopt: values.meshopt,
  });

  const charDir = join(outRoot, "characters");
  mkdirSync(charDir, { recursive: true });
  const id = `${race}_${presetId}`;
  const glbPath = join(charDir, `${id}.glb`);
  writeFileSync(glbPath, glb);

  const manifestDir = join(outRoot, "manifests");
  mkdirSync(manifestDir, { recursive: true });
  writeFileSync(
    join(manifestDir, `${id}.controller.json`),
    JSON.stringify(
      {
        id,
        race,
        preset: presetId,
        label: preset.label,
        animPack: preset.animPack,
        visibleMeshes: preset.visibleMeshes,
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

  console.log(`✓ ${id}.glb — ${clips.length} clips (${(glb.byteLength / 1024).toFixed(0)} KB)`);
  if (values.inspect) console.log("  stats:", JSON.stringify(await inspectGlb(glb)));
}

async function exportAnimBank(outRoot: string): Promise<void> {
  const { group } = composeCharacter("barbarians", []);
  const rels = allBankClipRels();
  const clips = rels.map((rel) => {
    try {
      return loadBakedClipFromDisk(rel, rel);
    } catch {
      return null;
    }
  }).filter((c): c is NonNullable<typeof c> => c !== null);

  const glb = await exportCharacterGlb(group, clips, { texturePath: null });
  mkdirSync(outRoot, { recursive: true });
  const outPath = join(outRoot, "anim-bank.glb");
  writeFileSync(outPath, glb);
  console.log(`✓ anim-bank.glb — ${clips.length}/${rels.length} clips (${(glb.byteLength / 1024).toFixed(0)} KB)`);
}

function copyStarterForms(destRoot: string): void {
  const formsDir = join(destRoot, "worge-forms");
  mkdirSync(formsDir, { recursive: true });
  for (const form of STARTER_FORMS) {
    const src = join(CHARACTER_VIEWER_PUBLIC, "assets", "forms", form, `${form}.glb`);
    const dest = join(formsDir, `${form}.glb`);
    if (!existsSync(src)) {
      console.warn(`  ! worge form missing locally: ${form} (run sync-r2-for-export)`);
      continue;
    }
    copyFileSync(src, dest);
    console.log(`✓ worge-forms/${form}.glb`);
  }
}

async function main(): Promise<void> {
  const format = values.format as TextureFormat;
  if (format !== "png" && format !== "webp") fail(`--format must be png|webp (got "${format}")`);

  const outRoot = values.out ?? GLB_OUT_DIR;
  mkdirSync(outRoot, { recursive: true });

  console.log("export-all-characters: anim bank…");
  await exportAnimBank(outRoot);

  console.log("export-all-characters: race × preset…");
  for (const race of RACE_IDS) {
    for (const preset of RACE_GEAR_PRESETS[race]) {
      await exportPreset(race, preset.id, format, outRoot);
    }
  }

  console.log("export-all-characters: starter worge forms…");
  copyStarterForms(outRoot);

  const index = {
    generatedAt: new Date().toISOString(),
    races: RACE_IDS,
    presets: ["mage", "knight", "ranger", "warrior", "unarmed"] as PresetId[],
    characters: RACE_IDS.flatMap((race) =>
      RACE_GEAR_PRESETS[race].map((p) => ({
        id: `${race}_${p.id}`,
        race,
        preset: p.id,
        glb: `characters/${race}_${p.id}.glb`,
        manifest: `manifests/${race}_${p.id}.controller.json`,
      })),
    ),
    animBank: "anim-bank.glb",
    worgeForms: STARTER_FORMS.map((f) => `worge-forms/${f}.glb`),
    rangerPets: {
      note: "wolf / gorilla / kangaroo GLBs are cataloged but not yet on CDN — stage under assets/pets/<id>/<id>.glb and upload to R2.",
      ids: ["wolf", "gorilla", "kangaroo"],
    },
    viewerExportWarning:
      "Do NOT use /viewer GLTF download — it omits animations, externalizes buffers, and exports pre-normalized scale. Use these offline GLBs instead.",
  };
  writeFileSync(join(outRoot, "index.json"), JSON.stringify(index, null, 2));
  console.log(`✓ index.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});