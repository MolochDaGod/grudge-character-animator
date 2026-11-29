/**
 * Pull race FBX/textures + every baked clip the GLB export pipeline needs from
 * the live GRUDGE CDN (assets.grudge-studio.com) into character-viewer/public/.
 *
 *   pnpm --filter @workspace/scripts run sync-r2-for-export
 */
import { mkdirSync, writeFileSync, existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  ANIM_PACK_CLIPS,
  RACE_ASSETS,
  RACE_IDS,
  SPRINT_CLIP,
} from "@workspace/character-kit";
import { ANIM_LIBRARY } from "@workspace/game-content";
import { CHARACTER_VIEWER_PUBLIC } from "./lib/glb/paths";

const CDN = (process.env.GRUDGE_CDN ?? "https://assets.grudge-studio.com").replace(/\/+$/, "");
const CONCURRENCY = Math.max(1, Number(process.env.SYNC_CONCURRENCY ?? "12"));

function localPath(urlPath: string): string {
  return join(CHARACTER_VIEWER_PUBLIC, urlPath.replace(/^\/+/, ""));
}

function collectBakedRels(): string[] {
  const rels = new Set<string>();
  for (const pack of Object.values(ANIM_PACK_CLIPS)) {
    rels.add(pack.idle);
    rels.add(pack.walk);
    rels.add(pack.run);
    rels.add(pack.attack);
  }
  rels.add(SPRINT_CLIP);
  for (const entry of ANIM_LIBRARY) {
    if (entry.baked) rels.add(entry.baked);
  }
  return [...rels];
}

async function fetchToDisk(urlPath: string): Promise<"ok" | "skip" | "miss"> {
  const dest = localPath(urlPath);
  const url = `${CDN}${urlPath.startsWith("/") ? urlPath : `/${urlPath}`}`;
  if (existsSync(dest) && statSync(dest).size > 0) return "skip";
  mkdirSync(dirname(dest), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) return "miss";
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(dest, buf);
  return "ok";
}

async function runPool<T>(items: T[], worker: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const runners = Array.from({ length: CONCURRENCY }, async () => {
    while (i < items.length) {
      const idx = i++;
      await worker(items[idx]!);
    }
  });
  await Promise.all(runners);
}

async function main(): Promise<void> {
  const paths = new Set<string>();
  for (const race of RACE_IDS) {
    const a = RACE_ASSETS[race];
    paths.add(a.modelUrl);
    paths.add(a.textureUrl);
  }
  for (const rel of collectBakedRels()) {
    paths.add(`/anims/baked/${rel}.json`);
  }
  // Starter worge animal forms (self-contained GLBs on CDN).
  for (const form of ["bear", "boar", "goat", "iguana"] as const) {
    paths.add(`/assets/forms/${form}/${form}.glb`);
  }
  for (const skin of ["wk", "brb", "dwf", "elf", "orc", "ud"] as const) {
    paths.add(`/assets/forms/iguana/Iguana_${skin}.webp`);
  }

  const list = [...paths];
  let ok = 0;
  let skip = 0;
  let miss = 0;

  console.log(`sync-r2-for-export: ${list.length} objects from ${CDN}`);
  await runPool(list, async (p) => {
    const status = await fetchToDisk(p);
    if (status === "ok") {
      ok++;
      console.log(`  + ${p}`);
    } else if (status === "skip") {
      skip++;
    } else {
      miss++;
      console.warn(`  ! missing ${p}`);
    }
  });

  console.log(`done: ${ok} downloaded, ${skip} cached, ${miss} missing`);
  if (miss > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});