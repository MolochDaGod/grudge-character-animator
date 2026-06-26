// extract-glb-manifest — walk the generated GLB output tree and write
// `models-glb/glb-manifest.json`: a flat index (category + root-relative URL +
// byte size) of every baked GLB. Consumers (and R2 upload) read this to know
// what exists without scanning the bucket. Run after the export-* scripts.
//
// Usage:
//   pnpm --filter @workspace/scripts run extract-glb-manifest
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { CHARACTER_VIEWER_PUBLIC, GLB_OUT_DIR } from "./lib/glb/paths";

type GlbCategory = "anim-bank" | "character" | "base" | "gear";

interface GlbEntry {
  category: GlbCategory;
  /** Root-relative URL = R2 object key (e.g. "models-glb/bases/orcs.glb"). */
  url: string;
  bytes: number;
}

function categorize(url: string): GlbCategory {
  if (url.endsWith("/anim-bank.glb") || url.endsWith("models-glb/anim-bank.glb")) {
    return "anim-bank";
  }
  if (url.includes("/characters/")) return "character";
  if (url.includes("/bases/")) return "base";
  if (url.includes("/gear/")) return "gear";
  return "character";
}

function walkGlbs(dir: string, out: string[]): void {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walkGlbs(full, out);
    else if (name.toLowerCase().endsWith(".glb")) out.push(full);
  }
}

function main(): void {
  if (!existsSync(GLB_OUT_DIR)) {
    console.error(
      `extract-glb-manifest: ${GLB_OUT_DIR} does not exist — run the export-* scripts first.`,
    );
    process.exit(1);
  }

  const files: string[] = [];
  walkGlbs(GLB_OUT_DIR, files);
  files.sort();

  const entries: GlbEntry[] = files.map((full) => {
    const url = relative(CHARACTER_VIEWER_PUBLIC, full).split("\\").join("/");
    return { category: categorize(url), url, bytes: statSync(full).size };
  });

  const manifest = {
    generatedAt: new Date().toISOString(),
    count: entries.length,
    totalBytes: entries.reduce((n, e) => n + e.bytes, 0),
    entries,
  };

  const outPath = join(GLB_OUT_DIR, "glb-manifest.json");
  writeFileSync(outPath, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`✓ ${outPath} — ${entries.length} GLBs (${(manifest.totalBytes / 1024 / 1024).toFixed(1)} MB)`);
}

main();
