/**
 * Generate the baked-animation manifest from the real baked-clip bytes.
 *
 * Walks `character-viewer/public/anims/baked/**` and writes a flat index of
 * every baked Bip001 clip (rel path, category, name, duration, track count) to
 * `anim-manifest.json` in that same folder. The manifest is fetched at runtime
 * by the `/game` Animations codex (served via the shared proxy) so it can list
 * every baked clip and flag which are wired into the 3D world. Mirrors the
 * ground-truth pattern used by `extract-mesh-manifest`.
 *
 * Run after baking new clips:
 *
 *     pnpm --filter @workspace/scripts run extract-anim-manifest
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const BAKED_ROOT = join(REPO_ROOT, "artifacts/character-viewer/public/anims/baked");
const MANIFEST_NAME = "anim-manifest.json";
const OUTPUT = join(BAKED_ROOT, MANIFEST_NAME);

interface BakedEntry {
  rel: string;
  category: string;
  name: string;
  duration: number;
  tracks: number;
}

function walk(dir: string, out: string[]): void {
  for (const ent of readdirSync(dir)) {
    const full = join(dir, ent);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (ent.endsWith(".json") && ent !== MANIFEST_NAME) out.push(full);
  }
}

function main(): void {
  const files: string[] = [];
  walk(BAKED_ROOT, files);
  files.sort();

  const clips: BakedEntry[] = [];
  for (const f of files) {
    const rel = relative(BAKED_ROOT, f).replace(/\\/g, "/").replace(/\.json$/, "");
    let duration = 0;
    let tracks = 0;
    try {
      const j = JSON.parse(readFileSync(f, "utf8")) as { duration?: number; tracks?: unknown[] };
      duration = Math.round((j.duration ?? 0) * 100) / 100;
      tracks = Array.isArray(j.tracks) ? j.tracks.length : 0;
    } catch {
      // leave zeros — a malformed baked file still appears in the index
    }
    const lastSlash = rel.lastIndexOf("/");
    clips.push({
      rel,
      category: lastSlash >= 0 ? rel.slice(0, lastSlash) : "(root)",
      name: lastSlash >= 0 ? rel.slice(lastSlash + 1) : rel,
      duration,
      tracks,
    });
  }

  const out = { generatedAt: new Date().toISOString(), count: clips.length, clips };
  writeFileSync(OUTPUT, JSON.stringify(out, null, 2) + "\n");
  console.log(`[anim-manifest] wrote ${clips.length} clip(s) → ${relative(REPO_ROOT, OUTPUT)}`);
}

main();
