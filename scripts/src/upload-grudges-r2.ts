/**
 * Upload ONLY the staged grudges-era asset subtree
 * (`artifacts/character-viewer/public/assets/grudges/**`) to the live
 * `grudge-assets` R2 bucket over the S3-compatible API.
 *
 * The R2 object KEY equals the URL path the apps request (e.g.
 * `assets/grudges/heavy/heavy.fbx`), so character-viewer (Grudges tab) and
 * arpg-game resolve the Heavy model + clips identically whether they read from
 * same-origin in dev or from `assets.grudge-studio.com` in a build/deploy.
 *
 * This is deliberately separate from `upload-r2.ts` (which ships the whole
 * dist/public assets/anims/models-glb tree) so the heavy 453 MB asset tree is
 * never re-uploaded just to push the ~17 MB Heavy pack.
 *
 * Credentials are read from the Replit object-storage env (CF_ACCOUNT_ID +
 * OBJECT_STORAGE_KEY/SECRET), falling back to the R2_* names used by upload-r2.
 * R2_BUCKET defaults to `grudge-assets`.
 */
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { readdirSync, statSync, readFileSync, existsSync } from "node:fs";
import { resolve, join, relative, sep, extname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const PUBLIC_ROOT = join(REPO_ROOT, "artifacts/character-viewer/public");
const SUBTREE = join(PUBLIC_ROOT, "assets/grudges");

const CONCURRENCY = Math.max(1, Number(process.env.R2_CONCURRENCY ?? "8"));

const CONTENT_TYPES: Record<string, string> = {
  ".fbx": "application/octet-stream",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".bin": "application/octet-stream",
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
  const accountId = process.env.CF_ACCOUNT_ID ?? process.env.R2_ACCOUNT_ID;
  const accessKeyId =
    process.env.OBJECT_STORAGE_KEY ?? process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey =
    process.env.OBJECT_STORAGE_SECRET ?? process.env.R2_SECRET_ACCESS_KEY;
  const missing: string[] = [];
  if (!accountId) missing.push("CF_ACCOUNT_ID|R2_ACCOUNT_ID");
  if (!accessKeyId) missing.push("OBJECT_STORAGE_KEY|R2_ACCESS_KEY_ID");
  if (!secretAccessKey) missing.push("OBJECT_STORAGE_SECRET|R2_SECRET_ACCESS_KEY");
  if (missing.length) {
    console.error(`Missing required env: ${missing.join(", ")}`);
    process.exit(1);
  }
  return {
    accountId: accountId!,
    accessKeyId: accessKeyId!,
    secretAccessKey: secretAccessKey!,
    bucket: process.env.R2_BUCKET ?? "grudge-assets",
  };
}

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

  if (!existsSync(SUBTREE)) {
    console.error(`Staged grudges assets not found at ${SUBTREE}`);
    process.exit(1);
  }

  const files = walk(SUBTREE);
  if (files.length === 0) {
    console.error(`No files found under ${SUBTREE}`);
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
      // Key relative to PUBLIC_ROOT → `assets/grudges/...` (matches URL path).
      const key = relative(PUBLIC_ROOT, file).split(sep).join("/");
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
        if (done % 10 === 0) console.log(`  ${done}/${files.length} uploaded`);
      } catch (e) {
        failed++;
        console.error(`  FAIL ${key}: ${(e as Error).message}`);
      }
    }
  }

  console.log(
    `Uploading ${files.length} grudges files -> r2://${env.bucket} (concurrency ${CONCURRENCY})`,
  );
  await Promise.all(Array.from({ length: CONCURRENCY }, uploadWorker));
  console.log(`Done. ${done} uploaded, ${failed} failed.`);
  if (failed) process.exit(1);
}

main();
