/**
 * Validate customization profiles against mesh-manifest.json ground truth.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const MANIFEST_PATH = join(REPO_ROOT, "artifacts/character-viewer/public/assets/mesh-manifest.json");

async function main() {
  if (!existsSync(MANIFEST_PATH)) {
    console.error("[validate-customization-profiles] missing mesh-manifest.json");
    process.exit(2);
  }
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8")) as {
    races: Record<string, { meshes: string[] }>;
  };

  const mod = await import(
    pathToFileURL(join(REPO_ROOT, "lib/character-kit/src/generated/customizationProfiles.data.ts")).href
  );
  const heads = mod.RACE_HEAD_PROFILES as Record<string, { meshId: string }[]>;
  const bodies = mod.RACE_BODY_PROFILES as Record<string, { meshId: string }[]>;

  const errors: string[] = [];

  for (const [raceId, race] of Object.entries(manifest.races)) {
    const known = new Set(race.meshes);
    const manifestHeads = race.meshes.filter((m) => /head/i.test(m));
    const manifestBodies = race.meshes.filter((m) => /body/i.test(m));

    const profileHeadIds = new Set((heads[raceId] ?? []).map((p) => p.meshId));
    const profileBodyIds = new Set((bodies[raceId] ?? []).map((p) => p.meshId));

    for (const id of manifestHeads) {
      if (!profileHeadIds.has(id)) {
        errors.push(`${raceId}: head mesh ${id} in FBX but missing from RACE_HEAD_PROFILES`);
      }
    }
    for (const id of profileHeadIds) {
      if (!known.has(id)) {
        errors.push(`${raceId}: head profile ${id} not in mesh-manifest`);
      }
    }
    for (const id of manifestBodies) {
      if (!profileBodyIds.has(id)) {
        errors.push(`${raceId}: body mesh ${id} in FBX but missing from RACE_BODY_PROFILES`);
      }
    }
    for (const id of profileBodyIds) {
      if (!known.has(id)) {
        errors.push(`${raceId}: body profile ${id} not in mesh-manifest`);
      }
    }
  }

  if (errors.length) {
    console.error("[validate-customization-profiles] FAILED:");
    for (const e of errors) console.error(`  • ${e}`);
    console.error("[validate-customization-profiles] run: pnpm --filter @workspace/scripts run extract-customization-profiles");
    process.exit(1);
  }

  console.log("[validate-customization-profiles] OK — all head/body meshes have profiles");
}

main();