/**
 * Extract real mesh names from each race's customizable character FBX
 * and write them to `public/assets/mesh-manifest.json`.
 *
 * The character viewer's catalogs and gear presets MUST only reference
 * mesh names that appear in this manifest. Run after adding/changing
 * any character FBX:
 *
 *     pnpm --filter @workspace/scripts run extract-mesh-manifest
 *
 * Then run the validator to ensure no drift:
 *
 *     pnpm --filter @workspace/scripts run validate-mesh-catalog
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

interface RaceSpec {
  raceId: string;
  abbr: string;
  fbxPath: string;
}

const REPO_ROOT  = resolve(fileURLToPath(import.meta.url), "../../..");
const ASSET_ROOT = join(REPO_ROOT, "artifacts/character-viewer/public/assets");
const OUTPUT = join(ASSET_ROOT, "mesh-manifest.json");

const RACES: RaceSpec[] = [
  { raceId: "barbarians",       abbr: "BRB", fbxPath: join(ASSET_ROOT, "barbarians/models/characters/BRB_Characters_customizable.FBX") },
  { raceId: "dwarves",          abbr: "DWF", fbxPath: join(ASSET_ROOT, "dwarves/models/characters/DWF_Characters_customizable.FBX") },
  { raceId: "high-elves",       abbr: "ELF", fbxPath: join(ASSET_ROOT, "elves/models/characters/ELF_Characters_customizable.FBX") },
  { raceId: "orcs",             abbr: "ORC", fbxPath: join(ASSET_ROOT, "orcs/models/characters/ORC_Characters_Customizable.FBX") },
  { raceId: "undead",           abbr: "UD",  fbxPath: join(ASSET_ROOT, "undead/models/characters/UD_Characters_customizable.FBX") },
  { raceId: "western-kingdoms", abbr: "WK",  fbxPath: join(ASSET_ROOT, "western-kingdoms/models/characters/WK_Characters_customizable.FBX") },
];

/**
 * FBX binary stores Object/Model names as null-terminated ASCII strings.
 * Mesh names follow a consistent `<ABBR>_<slot>_<variant>` pattern so we can
 * extract them by scanning the byte buffer for printable ASCII runs that match.
 *
 * To prevent non-mesh metadata names (textures, FBX root nodes, exporter
 * artifacts like `_Export` / `_New`) from polluting the manifest, we ONLY
 * accept names matching one of the known slot patterns below. The manifest
 * is then truly authoritative: any preset/catalog ID validated against it
 * is guaranteed to refer to a real character mesh.
 */
const SLOT_PATTERNS: RegExp[] = [
  /_(head|body|arms|legs|shoulderpads)_[A-Za-z0-9]+$/i,  // skinned body parts
  /_Shield_[A-Za-z0-9]+$/i,                              // static shields
  /_shield_[A-Za-z0-9]+$/,                               // ELF lowercase shields
  /_weapon_[A-Za-z0-9_]+$/i,                             // static weapons
  /_Weapon_[A-Za-z0-9_]+$/,                              // DWF capital
  /_Xtra_[A-Za-z0-9]+$/i,                                // bag / quiver / wood prop
];

function isRealMeshName(name: string): boolean {
  return SLOT_PATTERNS.some((re) => re.test(name));
}

function extractMeshNames(buf: Buffer, abbr: string): string[] {
  const names = new Set<string>();
  const text = buf.toString("latin1");
  // Case-insensitive prefix match so future asset packs with mixed casing still work.
  const re = new RegExp(`\\b${abbr}_[A-Za-z0-9_]+`, "gi");
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const name = m[0];
    if (!isRealMeshName(name)) continue;
    names.add(name);
  }
  return [...names].sort();
}

interface MeshManifest {
  generatedAt: string;
  races: Record<string, {
    abbr: string;
    fbxPath: string;
    meshes: string[];
  }>;
}

function main(): void {
  const out: MeshManifest = { generatedAt: new Date().toISOString(), races: {} };
  for (const r of RACES) {
    if (!existsSync(r.fbxPath)) {
      console.warn(`[extract] missing FBX for ${r.raceId}: ${r.fbxPath} — skipping`);
      continue;
    }
    const buf = readFileSync(r.fbxPath);
    const meshes = extractMeshNames(buf, r.abbr);
    out.races[r.raceId] = {
      abbr: r.abbr,
      fbxPath: r.fbxPath.replace(`${ASSET_ROOT}/`, ""),
      meshes,
    };
    void meshes;
    console.log(`[extract] ${r.raceId}: ${meshes.length} meshes`);
  }
  writeFileSync(OUTPUT, JSON.stringify(out, null, 2) + "\n");
  console.log(`[extract] wrote ${OUTPUT}`);
}

main();
