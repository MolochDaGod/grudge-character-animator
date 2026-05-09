/**
 * Validate that every mesh ID in `meshCatalog.ts` (catalogs AND gear presets)
 * exists in the ground-truth `mesh-manifest.json`. Exits non-zero on drift.
 *
 * This is the safety net for the "designed-system" pattern:
 *   • the manifest is regenerated from real FBX bytes
 *   • catalogs/presets must reference only manifest-known names
 *   • presets must produce a "complete" character (head + body + arms + legs)
 *
 * Run:
 *
 *     pnpm --filter @workspace/scripts run validate-mesh-catalog
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT      = resolve(fileURLToPath(import.meta.url), "../../..");
const MANIFEST_PATH  = join(REPO_ROOT, "artifacts/character-viewer/public/assets/mesh-manifest.json");
const CATALOG_PATH   = join(REPO_ROOT, "artifacts/character-viewer/src/types/meshCatalog.ts");
const RACES_PATH     = join(REPO_ROOT, "artifacts/character-viewer/src/types/races.ts");

interface MeshManifest {
  races: Record<string, { abbr: string; meshes: string[] }>;
}

function loadManifest(): MeshManifest {
  if (!existsSync(MANIFEST_PATH)) {
    console.error(`[validate] manifest not found: ${MANIFEST_PATH}`);
    console.error(`[validate] run: pnpm --filter @workspace/scripts run extract-mesh-manifest`);
    process.exit(2);
  }
  return JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as MeshManifest;
}

function loadRaceIds(): string[] {
  const src = readFileSync(RACES_PATH, "utf8");
  return [...src.matchAll(/^\s*id:\s*"([^"]+)"/gm)].map((m) => m[1]);
}

/**
 * Parse meshCatalog.ts to extract:
 *   • per-race catalog entries (id strings inside *_MESH_CATALOG)
 *   • per-race preset visibleMeshes arrays
 *   • the registry mapping (RACE_MESH_CATALOG / RACE_GEAR_PRESETS)
 */
interface ParsedCatalog {
  raceCatalogs: Record<string, string[]>;   // raceId → mesh IDs
  racePresets:  Record<string, Array<{ id: string; visibleMeshes: string[] }>>;
}

function parseCatalog(): ParsedCatalog {
  const src = readFileSync(CATALOG_PATH, "utf8");

  // Split by `// ─── RACENAME ` block markers; each block has its own _MESH_CATALOG and _GEAR_PRESETS
  const result: ParsedCatalog = { raceCatalogs: {}, racePresets: {} };

  // Resolve the registry maps to learn which abbr-block belongs to which raceId
  const registryMap = (constName: string): Record<string, string> => {
    const re = new RegExp(`export const ${constName}[^=]*=\\s*\\{([\\s\\S]*?)\\};`);
    const m = src.match(re);
    if (!m) return {};
    const body = m[1];
    const out: Record<string, string> = {};
    // Lines like:  "barbarians":       BRB_MESH_CATALOG,
    for (const line of body.split("\n")) {
      const lm = line.match(/"?([\w-]+)"?\s*:\s*([A-Z][A-Z0-9_]*)/);
      if (lm) out[lm[1]] = lm[2];
    }
    return out;
  };

  const catalogReg = registryMap("RACE_MESH_CATALOG");
  const presetReg  = registryMap("RACE_GEAR_PRESETS");

  // For each raceId in catalogReg, find the corresponding `export const FOO_MESH_CATALOG = [ ... ];`
  for (const [raceId, constName] of Object.entries(catalogReg)) {
    const re = new RegExp(`export const ${constName}[^=]*=\\s*\\[([\\s\\S]*?)\\];`);
    const m = src.match(re);
    if (!m) continue;
    const body = m[1];
    // Mesh entries have shape  id:"..."   or  {id:"..."}
    const ids = [...body.matchAll(/id\s*:\s*"([^"]+)"/g)].map((mm) => mm[1]);
    // Plus entries(["X","Y",...], ...) helper used for BRB
    for (const ent of body.matchAll(/entries\(\[([^\]]+)\]/g)) {
      for (const s of ent[1].matchAll(/"([^"]+)"/g)) ids.push(s[1]);
    }
    result.raceCatalogs[raceId] = ids;
  }

  for (const [raceId, constName] of Object.entries(presetReg)) {
    const re = new RegExp(`export const ${constName}[^=]*=\\s*\\[([\\s\\S]*?)\\];`);
    const m = src.match(re);
    if (!m) continue;
    const body = m[1];
    const presets: Array<{ id: string; visibleMeshes: string[] }> = [];
    // Each preset: { id: "...", ..., visibleMeshes: ["a","b",...] }
    for (const p of body.matchAll(/\{\s*id:\s*"([^"]+)"[\s\S]*?visibleMeshes:\s*\[([^\]]+)\]/g)) {
      const id = p[1];
      const visibleMeshes = [...p[2].matchAll(/"([^"]+)"/g)].map((mm) => mm[1]);
      presets.push({ id, visibleMeshes });
    }
    result.racePresets[raceId] = presets;
  }

  return result;
}

function main(): void {
  const manifest = loadManifest();
  const raceIds = loadRaceIds();
  const parsed = parseCatalog();

  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Every race in races.ts must have a manifest entry, a catalog, and presets
  for (const raceId of raceIds) {
    if (!manifest.races[raceId]) errors.push(`race "${raceId}" missing from mesh-manifest.json`);
    if (!parsed.raceCatalogs[raceId]) errors.push(`race "${raceId}" missing from RACE_MESH_CATALOG`);
    if (!parsed.racePresets[raceId])  errors.push(`race "${raceId}" missing from RACE_GEAR_PRESETS`);
  }

  // 2. Every catalog mesh ID must exist in the manifest
  for (const [raceId, ids] of Object.entries(parsed.raceCatalogs)) {
    const real = new Set(manifest.races[raceId]?.meshes ?? []);
    for (const id of ids) {
      if (!real.has(id)) errors.push(`catalog [${raceId}]: "${id}" not in FBX`);
    }
  }

  // 3. Every preset mesh ID must exist in the manifest
  // 4. Every preset must include at least one Head, Body, Arms, Legs mesh
  for (const [raceId, presets] of Object.entries(parsed.racePresets)) {
    const real = new Set(manifest.races[raceId]?.meshes ?? []);
    for (const p of presets) {
      const slots = { head: false, body: false, arms: false, legs: false };
      for (const id of p.visibleMeshes) {
        if (!real.has(id)) errors.push(`preset [${raceId}/${p.id}]: "${id}" not in FBX`);
        const lower = id.toLowerCase();
        if (lower.includes("_head_") || /_head[_$]/i.test(id) || lower.endsWith("_head")) slots.head = true;
        if (lower.includes("_body_")) slots.body = true;
        if (lower.includes("_arms_")) slots.arms = true;
        if (lower.includes("_legs_")) slots.legs = true;
      }
      const missing = (Object.keys(slots) as Array<keyof typeof slots>).filter((k) => !slots[k]);
      if (missing.length) {
        errors.push(`preset [${raceId}/${p.id}]: missing slot(s) → ${missing.join(", ")} (preset must produce a complete character)`);
      }
    }
  }

  // 5. Warn (don't fail) on FBX meshes that are not categorised in any catalog.
  //    Filter out FBX root-node names and texture-only entries — those aren't
  //    real character parts (they're file-level metadata exposed as objects).
  const NON_PART_RE = /(_customizable|_Customizable|_StandardUnits_Textures|_Units_Export|_New|_extra_shoulders_shieldsFix|_HighElves_Texture)$/;
  for (const [raceId, info] of Object.entries(manifest.races)) {
    const declared = new Set(parsed.raceCatalogs[raceId] ?? []);
    for (const m of info.meshes) {
      if (declared.has(m)) continue;
      if (NON_PART_RE.test(m)) continue;
      warnings.push(`uncategorised mesh [${raceId}]: "${m}" exists in FBX but not in catalog`);
    }
  }

  for (const w of warnings) console.warn(`[validate] WARN  ${w}`);
  for (const e of errors)   console.error(`[validate] ERROR ${e}`);

  if (errors.length) {
    console.error(`\n[validate] ${errors.length} error(s), ${warnings.length} warning(s)`);
    process.exit(1);
  }
  console.log(`[validate] OK — ${Object.keys(parsed.raceCatalogs).length} race(s) checked, ${warnings.length} warning(s)`);
}

main();
