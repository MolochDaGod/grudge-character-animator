/**
 * Upload the character-viewer's large static assets (assets/** + anims/**) to a
 * Cloudflare R2 bucket over the S3-compatible API. The R2 object KEY equals the
 * URL path the SPA requests (e.g. `anims/baked/idle.json`), so the Pages
 * `_worker.js` can map `/assets/*` and `/anims/*` straight onto the bucket with
 * no app code changes.
 *
 * Build the SPA first so the symlinked `anims/` tree is materialized:
 *
 *     PORT=5173 BASE_PATH=/ pnpm --filter @workspace/character-viewer build
 *
 * Then upload (the user supplies their own R2 credentials):
 *
 *     R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... \
 *     pnpm --filter @workspace/scripts run upload-r2
 *
 * R2_BUCKET defaults to `grudge-assets` (the live GRUDGE bucket fronted by
 * assets.grudge-studio.com); set it only to target a different bucket.
 *
 * Optional env: ASSET_ROOT (defaults to the built dist/public), R2_CONCURRENCY.
 */
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { readdirSync, statSync, readFileSync, existsSync } from "node:fs";
import { resolve, join, relative, sep, extname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");

const ASSET_ROOT = process.env.ASSET_ROOT
  ? resolve(process.env.ASSET_ROOT)
  : join(REPO_ROOT, "artifacts/character-viewer/dist/public");

const CONCURRENCY = Math.max(1, Number(process.env.R2_CONCURRENCY ?? "8"));
// Top-level asset roots to upload. Override with R2_DIRS (comma-separated) to push
// only a subset — e.g. `R2_DIRS=anims` to ship freshly-baked clips without
// re-walking the ~450 MB `assets` tree.
const DIRS = (process.env.R2_DIRS?.split(",").map((s) => s.trim()).filter(Boolean)) ?? [
  "assets",
  "anims",
  "models-glb",
];

const CONTENT_TYPES: Record<string, string> = {
  ".fbx": "application/octet-stream",
  ".tga": "image/x-tga",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".ico": "image/x-icon",
  ".mat": "text/plain",
  ".txt": "text/plain",
};

function contentType(p: string): string {
  return CONTENT_TYPES[extname(p).toLowerCase()] ?? "application/octet-stream";
}

function requireEnv(): {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
} {
  const keys = [
    "R2_ACCOUNT_ID",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
  ] as const;
  const missing = keys.filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`Missing required env: ${missing.join(", ")}`);
    process.exit(1);
  }
  return {
    accountId: process.env.R2_ACCOUNT_ID!,
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    bucket: process.env.R2_BUCKET ?? "grudge-assets",
  };
}

/** Recursive walk that follows symlinks (statSync resolves them). */
function walk(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else if (st.isFile()) acc.push(full);
  }
  return acc;
}

async function main(): Promise<void> {
  const env = requireEnv();

  if (!existsSync(ASSET_ROOT)) {
    console.error(
      `Asset root not found: ${ASSET_ROOT}\n` +
        "Build the SPA first: PORT=5173 BASE_PATH=/ pnpm --filter @workspace/character-viewer build",
    );
    process.exit(1);
  }

  const files: string[] = [];
  for (const d of DIRS) walk(join(ASSET_ROOT, d), files);

  if (files.length === 0) {
    console.error(
      `No files found under ${DIRS.join(", ")} in ${ASSET_ROOT}. ` +
        "If anims/ is empty, copy the symlink target: cp -RL public/anims dist/public/anims",
    );
    process.exit(1);
  }

  const s3 = new S3Client({
    region: "auto",
    endpoint: `https://${env.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.accessKeyId,
      secretAccessKey: env.secretAccessKey,
    },
  });

  let done = 0;
  let failed = 0;
  const queue = [...files];

  async function uploadWorker(): Promise<void> {
    for (;;) {
      const file = queue.pop();
      if (!file) return;
      const key = relative(ASSET_ROOT, file).split(sep).join("/");
      try {
        await s3.send(
          new PutObjectCommand({
            Bucket: env.bucket,
            Key: key,
            Body: readFileSync(file),
            ContentType: contentType(file),
            CacheControl: "public, max-age=31536000, immutable",
          }),
        );
        done++;
        if (done % 25 === 0) console.log(`  ${done}/${files.length} uploaded`);
      } catch (e) {
        failed++;
        console.error(`  FAIL ${key}: ${(e as Error).message}`);
      }
    }
  }

  console.log(
    `Uploading ${files.length} files from ${ASSET_ROOT} -> r2://${env.bucket} (concurrency ${CONCURRENCY})`,
  );
  await Promise.all(Array.from({ length: CONCURRENCY }, uploadWorker));
  console.log(`Done. ${done} uploaded, ${failed} failed.`);
  if (failed) process.exit(1);
}

main();
