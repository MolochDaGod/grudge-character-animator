#!/usr/bin/env node
/**
 * Upload lightweight UI art (KEEP_UNDER_ASSETS) to grudge-assets R2.
 * Keys match /assets/... paths served by assets.grudge-studio.com.
 */
import { readdirSync, statSync, readFileSync } from "node:fs";
import { join, extname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..", "public", "assets");
const KEEP = ["emblems", "class-emblems", "ui", "skills", "tools"];
const BUCKET = process.env.R2_BUCKET ?? "grudge-assets";

const CT = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".json": "application/json",
};

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

let ok = 0;
let fail = 0;

for (const sub of KEEP) {
  const base = join(ROOT, sub);
  try {
    readdirSync(base);
  } catch {
    console.warn(`skip missing ${sub}`);
    continue;
  }
  for (const file of walk(base)) {
    const key = "assets/" + relative(ROOT, file).replace(/\\/g, "/");
    const ct = CT[extname(file).toLowerCase()] ?? "application/octet-stream";
    const r = spawnSync(
      "wrangler",
      ["r2", "object", "put", `${BUCKET}/${key}`, "--file", file, "--content-type", ct, "--remote"],
      { stdio: "pipe", encoding: "utf8" },
    );
    if (r.status === 0) {
      ok++;
      console.log(`OK  ${key}`);
    } else {
      fail++;
      console.error(`FAIL ${key}\n${r.stderr || r.stdout}`);
    }
  }
}

console.log(`\n${ok} uploaded, ${fail} failed`);
if (fail > 0) process.exit(1);