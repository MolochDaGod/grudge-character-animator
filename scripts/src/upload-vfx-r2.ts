/**
 * Upload grudge-game VFX + environment GLBs to R2 under models/vfx/ and
 * models/environment/ (served at assets.grudge-studio.com).
 *
 *   R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... \
 *   pnpm --filter @workspace/scripts exec tsx scripts/src/upload-vfx-r2.ts
 */
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(fileURLToPath(import.meta.url), "../../..");
const ROOTS = [
  { local: "artifacts/grudge-game/public/assets/vfx", r2: "models/vfx" },
  { local: "artifacts/grudge-game/public/assets/environment", r2: "models/environment" },
];

function requireEnv() {
  const keys = ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"] as const;
  const missing = keys.filter((k) => !process.env[k]);
  if (missing.length) {
    console.error(`Missing: ${missing.join(", ")}`);
    process.exit(1);
  }
  return {
    accountId: process.env.R2_ACCOUNT_ID!,
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    bucket: process.env.R2_BUCKET ?? "grudge-assets",
  };
}

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else if (ent.name.endsWith(".glb") || ent.name.endsWith(".json")) out.push(p);
  }
  return out;
}

async function main(): Promise<void> {
  const env = requireEnv();
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${env.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: env.accessKeyId, secretAccessKey: env.secretAccessKey },
  });

  let uploaded = 0;
  for (const { local, r2 } of ROOTS) {
    const abs = join(REPO, local);
    for (const file of walk(abs)) {
      const rel = relative(abs, file).replace(/\\/g, "/");
      const key = `${r2}/${rel}`;
      const body = readFileSync(file);
      await client.send(
        new PutObjectCommand({
          Bucket: env.bucket,
          Key: key,
          Body: body,
          ContentType: file.endsWith(".json") ? "application/json" : "model/gltf-binary",
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
      console.log(`↑ ${key} (${(statSync(file).size / 1024).toFixed(1)} KB)`);
      uploaded++;
    }
  }
  console.log(`Done — ${uploaded} objects → ${env.bucket}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});