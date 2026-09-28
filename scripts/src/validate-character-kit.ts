/**
 * Validate that the DUPLICATED character data in `lib/character-kit` stays in
 * lockstep with the asset lab's source of truth in `character-viewer`. The 3D
 * world (`grudge-game` route `/world`) builds its character from `character-kit`,
 * so any drift silently renders a stale or mismatched character (wrong meshes /
 * textures). This mirrors the existing `validate-mesh-catalog` drift guard.
 *
 * Two surfaces are compared:
 *   • RACE_ASSETS  (character-kit/src/raceAssets.ts)
 *       ↔ RACES    (character-viewer/src/types/races.ts)
 *     fields: id, name, abbr, color, modelUrl, textureUrl (minus extension)
 *   • RACE_GEAR_PRESETS (character-kit/src/gearPresets.ts)
 *       ↔ RACE_GEAR_PRESETS (character-viewer/src/types/meshCatalog.ts)
 *     per race / per preset id: label, description, color, animPack, visibleMeshes
 *
 * The real TS modules are imported directly (type-only imports are stripped by
 * tsx, so no `three`/DOM code runs) and the live objects are deep-compared — far
 * more robust than parsing source text. Exits non-zero on drift.
 *
 * Run:
 *
 *     pnpm --filter @workspace/scripts run validate-character-kit
 */
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");

function modUrl(rel: string): string {
  return pathToFileURL(resolve(REPO_ROOT, rel)).href;
}

const errors: string[] = [];

// ─── load both sides ────────────────────────────────────────────────────────

interface KitRaceAsset {
  id: string;
  name: string;
  abbr: string;
  color: string;
  modelUrl: string;
  textureUrl: string;
}
interface ViewerRaceConfig {
  id: string;
  name: string;
  abbr: string;
  color: string;
  modelUrl: string;
  textureUrl: string;
}
interface GearPreset {
  id: string;
  label: string;
  description: string;
  color: string;
  animPack: string;
  visibleMeshes: string[];
}

async function main(): Promise<void> {
  const kit = (await import(modUrl("lib/character-kit/src/raceAssets.ts"))) as {
    RACE_ASSETS: Record<string, KitRaceAsset>;
  };
  const kitPresets = (await import(modUrl("lib/character-kit/src/gearPresets.ts"))) as {
    RACE_GEAR_PRESETS: Record<string, GearPreset[]>;
  };
  const viewer = (await import(modUrl("artifacts/character-viewer/src/types/races.ts"))) as {
    RACES: ViewerRaceConfig[];
  };
  const viewerCatalog = (await import(
    modUrl("artifacts/character-viewer/src/types/meshCatalog.ts")
  )) as { RACE_GEAR_PRESETS: Record<string, GearPreset[]> };

  validateRaceAssets(kit.RACE_ASSETS, viewer.RACES);
  validateGearPresets(kitPresets.RACE_GEAR_PRESETS, viewerCatalog.RACE_GEAR_PRESETS);

  if (errors.length) {
    for (const e of errors) console.error(`[validate] ERROR ${e}`);
    console.error(
      `\n[validate] ${errors.length} drift error(s) between lib/character-kit and character-viewer.`,
    );
    console.error(
      `[validate] Fix: edit BOTH sides in lockstep (raceAssets.ts ↔ races.ts, gearPresets.ts ↔ meshCatalog.ts).`,
    );
    process.exit(1);
  }
  console.log(
    `[validate] OK — character-kit matches character-viewer (race assets + gear presets in lockstep).`,
  );
}

// ─── RACE_ASSETS ↔ RACES ─────────────────────────────────────────────────────

const RACE_FIELDS: Array<keyof KitRaceAsset> = [
  "id",
  "name",
  "abbr",
  "color",
  "modelUrl",
  "textureUrl",
];

// textureUrl is compared minus its file extension (and any `#tint-…` fragment):
// the viewer loads the upright `.tga` atlases, while the kit keeps `.webp`
// (grudge-game's loadBodyTexture can't decode TGA) until upright webps are
// regenerated on R2. The atlas path itself must still match exactly.
function textureKey(url: string): string {
  return url.replace(/#tint-.*$/, "").replace(/\.[^./]+$/, "");
}

function validateRaceAssets(
  kit: Record<string, KitRaceAsset>,
  races: ViewerRaceConfig[],
): void {
  const viewerById = new Map(races.map((r) => [r.id, r]));
  const kitIds = Object.keys(kit);

  // race id set must match exactly
  for (const id of kitIds) {
    if (!viewerById.has(id)) {
      errors.push(`RACE_ASSETS race "${id}" has no matching race in races.ts (RACES)`);
    }
  }
  for (const r of races) {
    if (!kit[r.id]) {
      errors.push(`races.ts race "${r.id}" has no matching entry in RACE_ASSETS`);
    }
  }

  for (const id of kitIds) {
    const v = viewerById.get(id);
    if (!v) continue;
    const k = kit[id];
    for (const f of RACE_FIELDS) {
      const same =
        f === "textureUrl" ? textureKey(k[f]) === textureKey(v[f]) : k[f] === v[f];
      if (!same) {
        errors.push(
          `RACE_ASSETS["${id}"].${f} = ${JSON.stringify(k[f])} ` +
            `but races.ts has ${JSON.stringify(v[f])}`,
        );
      }
    }
  }
}

// ─── RACE_GEAR_PRESETS (kit) ↔ RACE_GEAR_PRESETS (meshCatalog) ────────────────

const PRESET_FIELDS: Array<keyof GearPreset> = ["label", "description", "color", "animPack"];

function validateGearPresets(
  kit: Record<string, GearPreset[]>,
  viewer: Record<string, GearPreset[]>,
): void {
  const kitRaces = Object.keys(kit);
  const viewerRaces = Object.keys(viewer);

  for (const id of kitRaces) {
    if (!viewer[id]) {
      errors.push(`RACE_GEAR_PRESETS race "${id}" missing from meshCatalog.ts`);
    }
  }
  for (const id of viewerRaces) {
    if (!kit[id]) {
      errors.push(`meshCatalog.ts race "${id}" missing from character-kit RACE_GEAR_PRESETS`);
    }
  }

  for (const race of kitRaces) {
    const vPresets = viewer[race];
    if (!vPresets) continue;
    const kPresets = kit[race];
    const vById = new Map(vPresets.map((p) => [p.id, p]));
    const kById = new Map(kPresets.map((p) => [p.id, p]));

    for (const p of kPresets) {
      if (!vById.has(p.id)) {
        errors.push(`preset [${race}/${p.id}] in character-kit but not in meshCatalog.ts`);
      }
    }
    for (const p of vPresets) {
      if (!kById.has(p.id)) {
        errors.push(`preset [${race}/${p.id}] in meshCatalog.ts but not in character-kit`);
      }
    }

    for (const p of kPresets) {
      const v = vById.get(p.id);
      if (!v) continue;
      for (const f of PRESET_FIELDS) {
        if (p[f] !== v[f]) {
          errors.push(
            `preset [${race}/${p.id}].${f} = ${JSON.stringify(p[f])} ` +
              `but meshCatalog.ts has ${JSON.stringify(v[f])}`,
          );
        }
      }
      if (!arraysEqual(p.visibleMeshes, v.visibleMeshes)) {
        errors.push(
          `preset [${race}/${p.id}].visibleMeshes = ${JSON.stringify(p.visibleMeshes)} ` +
            `but meshCatalog.ts has ${JSON.stringify(v.visibleMeshes)}`,
        );
      }
    }
  }
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

main().catch((err) => {
  console.error(`[validate] fatal: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(2);
});
