/**
 * One-command GRUDGE6 character bake — sync CDN inputs, export every race×preset
 * GLB with embedded clips + controller manifests, race bases, gear parts, anim
 * bank, and glb-manifest.json.
 *
 *   pnpm --filter @workspace/scripts run bake-characters
 *   pnpm --filter @workspace/scripts run bake-characters -- --out "C:/Users/david/Downloads/grudge6-baked-characters"
 *   pnpm --filter @workspace/scripts run bake-characters -- --skip-sync --gear --upload
 */
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseScriptArgs } from "./lib/glb/args";

const SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(SCRIPTS_DIR, "..", "..");

const { values } = parseScriptArgs({
  out: { type: "string" },
  format: { type: "string", default: "png" },
  meshopt: { type: "boolean", default: false },
  "skip-sync": { type: "boolean", default: false },
  gear: { type: "boolean", default: false },
  bases: { type: "boolean", default: false },
  upload: { type: "boolean", default: false },
});

function run(script: string, extraArgs: string[] = []): void {
  const args = ["--filter", "@workspace/scripts", "run", script];
  if (extraArgs.length) args.push("--", ...extraArgs);
  console.log(`\n▶ pnpm ${args.join(" ")}`);
  const r = spawnSync("pnpm", args, { cwd: REPO_ROOT, stdio: "inherit", shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

function main(): void {
  console.log("bake-characters — GRUDGE6 full pipeline");
  console.log("  deps: three + gltf-transform + sharp + meshoptimizer (see lib/glb/hierarchy.ts)");

  if (!values["skip-sync"]) {
    run("sync-r2-for-export");
  }

  const exportArgs = [`--format`, values.format as string];
  if (values.meshopt) exportArgs.push("--meshopt");
  if (values.out) exportArgs.push("--out", values.out as string);

  run("export-all-characters", exportArgs);

  const heroArgs = values.out ? ["--out", values.out as string] : [];
  if (values.format) heroArgs.push("--format", values.format as string);
  if (values.meshopt) heroArgs.push("--meshopt");
  run("export-hero-prefabs", heroArgs);

  if (values.bases) {
    run("export-race-base", [`--format`, values.format as string]);
  }

  if (values.gear) {
    run("export-gear-parts", [`--format`, values.format as string, "--texture"]);
  }

  if (values.out) {
    run("extract-glb-manifest", ["--out", values.out as string]);
    run("extract-island-anim-manifest", ["--root", values.out as string]);
  } else {
    run("extract-glb-manifest");
  }

  if (values.upload) {
    console.log("\n▶ upload models-glb to R2 (requires R2 credentials)");
    run("upload-r2");
  }

  const dest = values.out ?? "artifacts/character-viewer/public/models-glb";
  console.log(`\n✓ bake-characters complete → ${dest}`);
  console.log("  characters/     — 30 standalone GLBs (6 races × 5 presets)");
  console.log("  prefabs/        — 24 canonical hero GLBs (per-prefab meshes)");
  console.log("  prefabs-index.json — hero prefab catalog");
  console.log("  manifests/      — *.controller.json (AnimationDirector wiring)");
  console.log("  worge-forms/    — bear, boar, goat starter shapeshifts");
  console.log("  pets/           — wolf, gorilla, kangaroo ranger companions");
  console.log("  manifests/worge-forms|pets/ — island animal clip catalogs");
  console.log("  anim-bank.glb   — shared Bip001 clip library");
  console.log("  index.json      — catalog");
  console.log("  glb-manifest.json — R2 upload index");
}

main();