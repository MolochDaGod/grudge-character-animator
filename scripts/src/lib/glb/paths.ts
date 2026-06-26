// Shared filesystem paths for the GLB export pipeline. Assets physically live
// under the character-viewer artifact's `public/` tree (served root-relative at
// runtime); the exporter reads them straight off disk in Node.
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// scripts/src/lib/glb/paths.ts -> repo root is four directories up.
export const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");

export const CHARACTER_VIEWER_PUBLIC = join(REPO_ROOT, "artifacts/character-viewer/public");

// Baked GLB output tree (a sibling of `assets/` and `anims/` so the existing
// R2 upload + Pages worker can serve it with the same path = key convention).
export const GLB_OUT_DIR = join(CHARACTER_VIEWER_PUBLIC, "models-glb");

// Resolve a root-relative asset path (e.g. "/assets/...") to its on-disk file.
export function publicPath(rel: string): string {
  return join(CHARACTER_VIEWER_PUBLIC, rel.replace(/^\/+/, ""));
}
