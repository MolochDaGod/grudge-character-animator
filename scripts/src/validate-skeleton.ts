/**
 * Validate that the typed Bip001 bone dictionary (`src/types/skeleton.ts`)
 * matches the ground-truth skeleton extracted from the FBX
 * (`public/assets/skeleton-reference.json`). Exits non-zero on drift.
 *
 * This is the safety net for the skeleton-map foundation:
 *   • skeleton-reference.json is regenerated from the real FBX bind pose
 *   • skeleton.ts must declare exactly that bone set, with matching parents
 *   • every authored bone must classify as rigid | headNeck
 *
 * Run:
 *
 *     pnpm --filter @workspace/scripts run validate-skeleton
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT     = resolve(fileURLToPath(import.meta.url), "../../..");
const REF_PATH      = join(REPO_ROOT, "artifacts/character-viewer/public/assets/skeleton-reference.json");
const SKELETON_PATH = join(REPO_ROOT, "artifacts/character-viewer/src/types/skeleton.ts");

interface SkeletonRef {
  bones: Array<{ name: string; parent: string | null }>;
}

interface DictBone {
  name: string;
  parent: string | null;
  rigidity: string;
}

function loadRef(): SkeletonRef {
  if (!existsSync(REF_PATH)) {
    console.error(`[validate-skeleton] reference not found: ${REF_PATH}`);
    console.error(`[validate-skeleton] run: pnpm --filter @workspace/character-viewer run extract-skeleton-ref`);
    process.exit(2);
  }
  return JSON.parse(readFileSync(REF_PATH, "utf8")) as SkeletonRef;
}

/** Parse the BIP001_SKELETON array literal out of skeleton.ts. */
function parseDict(): DictBone[] {
  const src = readFileSync(SKELETON_PATH, "utf8");
  const m = src.match(/export const BIP001_SKELETON:[^=]*=\s*\[([\s\S]*?)\];/);
  if (!m) {
    console.error(`[validate-skeleton] could not find BIP001_SKELETON in skeleton.ts`);
    process.exit(2);
  }
  const bones: DictBone[] = [];
  // Each entry: { name: "X", role: "...", parent: <null|"Y">, rigidity: "...", ... }
  for (const row of m[1].matchAll(/\{\s*name:\s*"([^"]+)"[\s\S]*?parent:\s*(null|"[^"]+")[\s\S]*?rigidity:\s*"([^"]+)"[\s\S]*?\}/g)) {
    const parent = row[2] === "null" ? null : row[2].slice(1, -1);
    bones.push({ name: row[1], parent, rigidity: row[3] });
  }
  return bones;
}

function main(): void {
  const ref = loadRef();
  const dict = parseDict();

  const errors: string[] = [];

  const refByName = new Map(ref.bones.map((b) => [b.name, b]));
  const dictByName = new Map(dict.map((b) => [b.name, b]));

  // 1. Every ground-truth bone must be declared in the dictionary.
  for (const b of ref.bones) {
    if (!dictByName.has(b.name)) errors.push(`bone "${b.name}" in FBX ground truth but missing from skeleton.ts`);
  }

  // 2. Every dictionary bone must exist in the FBX ground truth.
  for (const b of dict) {
    if (!refByName.has(b.name)) errors.push(`bone "${b.name}" in skeleton.ts but not in FBX ground truth`);
  }

  // 3. Parents must match between dictionary and ground truth.
  for (const b of dict) {
    const r = refByName.get(b.name);
    if (r && r.parent !== b.parent) {
      errors.push(`bone "${b.name}": parent "${b.parent ?? "null"}" != FBX parent "${r.parent ?? "null"}"`);
    }
  }

  // 4. Every dictionary bone must classify as rigid | headNeck.
  for (const b of dict) {
    if (b.rigidity !== "rigid" && b.rigidity !== "headNeck") {
      errors.push(`bone "${b.name}": invalid rigidity "${b.rigidity}" (must be rigid | headNeck)`);
    }
  }

  for (const e of errors) console.error(`[validate-skeleton] ERROR ${e}`);

  if (errors.length) {
    console.error(`\n[validate-skeleton] ${errors.length} error(s) — dictionary drifted from FBX ground truth`);
    process.exit(1);
  }
  console.log(`[validate-skeleton] OK — ${dict.length} bones match ground truth (${ref.bones.length} in FBX)`);
}

main();
