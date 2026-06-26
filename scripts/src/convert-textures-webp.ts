/**
 * Convert every `.tga` body-atlas texture under the character-viewer assets tree
 * into a sibling `.webp`, decoding with THREE's *exact* TGALoader so the bytes
 * are identical to what the browser produces. The browser then reads the WebP
 * back via canvas into a DataTexture (flipY=false, SRGBColorSpace) — see
 * `src/config/textureLoader.ts` — yielding a texture byte-for-byte equivalent to
 * the old TGA path, so the in-place skin/overlay tint math is unaffected.
 *
 * Lossless WebP is used so per-pixel HSL skin-detection stays pixel-accurate.
 *
 *   pnpm --filter @workspace/scripts run convert-textures-webp
 */
import { readdir, readFile, stat } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { TGALoader } from "three/examples/jsm/loaders/TGALoader.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const ASSETS = join(ROOT, "artifacts/character-viewer/public/assets");

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full)));
    else if (entry.isFile() && /\.tga$/i.test(entry.name)) out.push(full);
  }
  return out;
}

function toWebpPath(tgaPath: string): string {
  return tgaPath.replace(/\.tga$/i, ".webp");
}

const loader = new TGALoader();

async function convertOne(
  tgaPath: string,
  force: boolean,
): Promise<{ skipped: boolean; inMB: number; outMB: number; ms: number }> {
  const webpPath = toWebpPath(tgaPath);
  const inBytes = (await stat(tgaPath)).size;

  if (!force && existsSync(webpPath)) {
    const outBytes = (await stat(webpPath)).size;
    return { skipped: true, inMB: inBytes / 1048576, outMB: outBytes / 1048576, ms: 0 };
  }

  const t0 = Date.now();
  const buf = await readFile(tgaPath);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  // TGALoader.parse returns { data: Uint8Array RGBA, width, height } in the
  // SAME row order the browser's TGALoader yields.
  const tex = loader.parse(ab as ArrayBuffer) as unknown as {
    data: Uint8Array;
    width: number;
    height: number;
  };
  const { data, width, height } = tex;

  await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), {
    raw: { width, height, channels: 4 },
  })
    .webp({ lossless: true, effort: 3 })
    .toFile(webpPath);

  const outBytes = (await stat(webpPath)).size;
  return { skipped: false, inMB: inBytes / 1048576, outMB: outBytes / 1048576, ms: Date.now() - t0 };
}

async function main() {
  const force = process.argv.includes("--force");
  const files = (await walk(ASSETS)).sort();
  if (files.length === 0) {
    console.log("No .tga files found under", ASSETS);
    return;
  }

  let totalIn = 0;
  let totalOut = 0;
  let converted = 0;
  let skipped = 0;

  for (const f of files) {
    const r = await convertOne(f, force);
    totalIn += r.inMB;
    totalOut += r.outMB;
    if (r.skipped) {
      skipped++;
    } else {
      converted++;
      console.log(
        `  ✓ ${f.replace(ROOT + "/", "")}  ${r.inMB.toFixed(1)}MB → ${r.outMB.toFixed(1)}MB  (${r.ms ?? 0}ms)`,
      );
    }
  }

  console.log(
    `\nDone. converted=${converted} skipped=${skipped}  ` +
      `total ${totalIn.toFixed(1)}MB → ${totalOut.toFixed(1)}MB ` +
      `(${(100 - (totalOut / totalIn) * 100).toFixed(0)}% smaller)`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
