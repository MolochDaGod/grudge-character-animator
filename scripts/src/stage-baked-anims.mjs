#!/usr/bin/env node
/**
 * Stage baked Bip001 clips so all frontends share the kebab SSOT used by
 * ANIM_PACK_CLIPS / LOCO_BAKED_BY_PACK / API_WEAPON_LOCO / attackChain.
 *
 * Copies (and renames space-named Mixamo sources → kebab) into:
 *   - artifacts/grudge-game/public/anims/baked
 *   - artifacts/character-viewer/public/anims/baked  (aliases only; keeps originals)
 *
 * Usage (monorepo root):
 *   node scripts/src/stage-baked-anims.mjs
 *   node scripts/src/stage-baked-anims.mjs --dry-run
 */
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const SRC = join(ROOT, "artifacts/character-viewer/public/anims/baked");
const DEST_GAME = join(ROOT, "artifacts/grudge-game/public/anims/baked");
const DEST_VIEWER = join(ROOT, "artifacts/character-viewer/public/anims/baked");
const dry = process.argv.includes("--dry-run");

/** Explicit source→dest (viewer may use Mixamo spaces; SSOT is kebab). */
const ALIASES = [
  ["sword_shield/sword and shield idle", "sword_shield/sword-and-shield-idle"],
  ["sword_shield/sword and shield run", "sword_shield/sword-and-shield-run"],
  ["sword_shield/sword and shield slash", "sword_shield/sword-and-shield-slash"],
  ["sword_shield/sword and shield attack", "sword_shield/sword-and-shield-attack"],
  ["sword_shield/sword and shield block", "sword_shield/sword-and-shield-block"],
  ["unarmed/fight_idle", "unarmed/fight_idle"],
  ["unarmed/punching", "unarmed/punching"],
  ["unarmed/hook_punch", "unarmed/hook_punch"],
  ["locomotion/walking", "locomotion/walking"],
  ["locomotion/running", "locomotion/running"],
  ["locomotion/idle", "locomotion/idle"],
  ["locomotion/jump", "locomotion/jump"],
  ["locomotion/left strafe", "locomotion/left-strafe"],
  ["locomotion/right strafe", "locomotion/right-strafe"],
  ["locomotion/left strafe walking", "locomotion/left-strafe-walking"],
  ["locomotion/right strafe walking", "locomotion/right-strafe-walking"],
  ["pistol/pistol idle", "pistol/pistol-idle"],
  ["pistol/pistol walk", "pistol/pistol-walk"],
  ["pistol/pistol run", "pistol/pistol-run"],
  ["pistol/gunplay", "pistol/gunplay"],
  ["rifle/idle", "rifle/idle"],
  ["rifle/firing", "rifle/firing"],
  ["rifle/walk forward", "rifle/walk-forward"],
  ["rifle/run forward", "rifle/run-forward"],
  // Prefer existing kebab rifle names used by ANIM_PACK_CLIPS when present as src.
  ["rifle/rifle-aiming-idle", "rifle/rifle-aiming-idle"],
  ["rifle/walking", "rifle/walking"],
  ["rifle/rifle-run", "rifle/rifle-run"],
  ["rifle/firing-rifle", "rifle/firing-rifle"],
  ["rifle/reloading", "rifle/reloading"],
  ["magic/standing-idle", "magic/standing-idle"],
  ["magic/standing-walk-forward", "magic/standing-walk-forward"],
  ["magic/standing-run-forward", "magic/standing-run-forward"],
  ["magic/standing-sprint-forward", "magic/standing-sprint-forward"],
  ["magic/staffattack", "magic/staffattack"],
  ["longbow/aim-idle", "longbow/aim-idle"],
  ["longbow/walk-forward", "longbow/walk-forward"],
  ["longbow/run-forward", "longbow/run-forward"],
  ["longbow/recoil", "longbow/recoil"],
  ["combat/attack", "combat/attack"],
  ["combat/finisher", "combat/finisher"],
  ["locomotion/torch_run", "locomotion/torch_run"],
];

function ensureDir(p) {
  if (!existsSync(p)) mkdirSync(p, { recursive: true });
}

function resolveSrc(srcRoot, destRoot, srcRel) {
  const primary = join(srcRoot, srcRel + ".json");
  if (existsSync(primary)) return primary;
  // Fallback: game tree may already hold kebab-only clips (combat/*).
  const fromGame = join(DEST_GAME, srcRel + ".json");
  if (existsSync(fromGame)) return fromGame;
  const fromDest = join(destRoot, srcRel + ".json");
  if (existsSync(fromDest)) return fromDest;
  return null;
}

function copyOne(srcRoot, destRoot, srcRel, destRel) {
  const src = resolveSrc(srcRoot, destRoot, srcRel);
  const dest = join(destRoot, destRel + ".json");
  if (!src) {
    return { ok: false, reason: "missing-src", srcRel, destRel };
  }
  if (src === dest) return { ok: true, reason: "same-file", srcRel, destRel };
  if (existsSync(dest)) {
    const ss = statSync(src).mtimeMs;
    const ds = statSync(dest).mtimeMs;
    if (ds >= ss) return { ok: true, reason: "up-to-date", srcRel, destRel };
  }
  if (!dry) {
    ensureDir(dirname(dest));
    copyFileSync(src, dest);
  }
  return { ok: true, reason: dry ? "would-copy" : "copied", srcRel, destRel };
}

const results = [];
for (const [s, d] of ALIASES) {
  results.push({ target: "game", ...copyOne(SRC, DEST_GAME, s, d) });
  // Viewer: only when renaming (kebab alias); skip identical paths that already exist.
  if (s !== d) {
    results.push({ target: "viewer", ...copyOne(SRC, DEST_VIEWER, s, d) });
  }
}

const copied = results.filter((r) => r.reason === "copied" || r.reason === "would-copy");
const missing = results.filter((r) => r.reason === "missing-src");
const upToDate = results.filter((r) => r.reason === "up-to-date" || r.reason === "exists" || r.reason === "same-file");

const manifest = {
  generatedAt: new Date().toISOString(),
  dryRun: dry,
  ssot: "kebab paths under /anims/baked used by ANIM_PACK_CLIPS + attackChain",
  aliases: ALIASES.map(([src, dest]) => ({ src, dest })),
  results,
};
if (!dry) {
  ensureDir(DEST_GAME);
  writeFileSync(join(DEST_GAME, "stage-manifest.json"), JSON.stringify(manifest, null, 2));
}

console.log(`[stage-baked-anims] src=${relative(ROOT, SRC)}`);
console.log(`[stage-baked-anims] game=${relative(ROOT, DEST_GAME)} viewer-aliases=${relative(ROOT, DEST_VIEWER)}`);
console.log(
  `[stage-baked-anims] copied/would=${copied.length} up-to-date=${upToDate.length} missing-src=${missing.length}`,
);
for (const r of missing) console.warn(`  MISSING ${r.target}: ${r.srcRel}`);
for (const r of copied) console.log(`  ${r.reason} [${r.target}]: ${r.srcRel} → ${r.destRel}`);
if (missing.length > 8) process.exitCode = 1;
