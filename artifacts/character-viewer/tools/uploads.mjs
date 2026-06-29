// ─────────────────────────────────────────────────────────────────────────────
// Uploaded-animation importer + registry generator.
//
// Two phases (run from the artifact dir):
//   node tools/uploads.mjs copy   → dedupe attached_assets/*.fbx (newest per name),
//                                    categorize, copy into public/anims/uploads/<cat>/
//   node tools/uploads.mjs gen    → scan public/anims/baked/uploads/** and emit a
//                                    typed registry src/types/uploadedAnims.ts
//
// Between the two, run the bake:  node tools/bake-anims.mjs uploads
// so every uploaded Mixamo clip is retargeted to Bip001 before the registry is
// generated (gen only lists clips that actually baked).
// ─────────────────────────────────────────────────────────────────────────────
import {
  readdirSync, statSync, copyFileSync, mkdirSync, writeFileSync, existsSync, rmSync,
  readFileSync,
} from "node:fs";
import { basename, join, relative } from "node:path";

const ATTACHED = "../../attached_assets";
const EXTRACTED_UPLOADS = join(ATTACHED, "extracted/uploads");
const UPLOADS_DIR = "public/anims/uploads";
const BAKED_UPLOADS = "public/anims/baked/uploads";
const OUT_TS = "src/types/uploadedAnims.ts";
const OVERRIDES_JSON = "tools/category-overrides.json";

// Optional manual category overrides written by the admin pipeline.
// Map of lowercased cleaned-slug -> category (locomotion|action|combat|special).
function loadOverrides() {
  try {
    if (!existsSync(OVERRIDES_JSON)) return {};
    const raw = JSON.parse(readFileSync(OVERRIDES_JSON, "utf8"));
    const out = {};
    for (const [k, v] of Object.entries(raw)) {
      if (VALID_CATS.has(v)) out[String(k).toLowerCase()] = v;
    }
    return out;
  } catch {
    return {};
  }
}

// Files that are NOT animation clips (character meshes / skeleton refs etc.).
// `Heavy_mixamo` is the bind-pose skeleton+skin shipped inside the Mixamo packs —
// it is a mesh, never a clip, so it must never be staged as an animation.
const SKIP = /BRB_Characters|_Characters_|customizable|Heavy_mixamo/i;

// ── name cleaning / humanizing ───────────────────────────────────────────────
// Strip the trailing "_<unix-ms>" timestamp Replit appends on upload.
function stripTimestamp(base) {
  return base.replace(/\.fbx$/i, "").replace(/_[0-9]{10,}$/i, "");
}
// Filesystem/URL-safe slug; keeps a leading mirror digit (1/2/3) intact.
function slug(name) {
  return name.replace(/[^A-Za-z0-9_]+/g, "_").replace(/_+/g, "_").replace(/^_|_$/g, "");
}
function humanize(clean) {
  let lead = "";
  const m = clean.match(/^([0-9])(.+)$/);
  let rest = clean;
  if (m) { lead = ` ${m[1]}`; rest = m[2]; }
  // split camelCase, normalize separators
  rest = rest
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = rest.split(" ").map((w) => {
    const lw = w.toLowerCase();
    if (lw === "aoe") return "AoE";
    if (lw === "1h") return "1H";
    if (lw === "2h") return "2H";
    if (lw === "var" || lw === "ver") return "Var";
    return w.charAt(0).toUpperCase() + w.slice(1);
  });
  return (words.join(" ") + lead).trim();
}

// ── categorization (category enum: locomotion | action | combat | special) ────
// `overrides` is the optional manual map (lowercased clean -> category); when a
// clip has an explicit override it wins over the name heuristics below.
function categorize(clean, overrides) {
  const ov = overrides && overrides[clean.toLowerCase()];
  if (ov) return ov;
  const lc = clean.toLowerCase();
  if (/dance|bboy|hip_hop|hiphop|breakdance|running_man|soul_spin/.test(lc)) return "special";
  if (/attack|slash|stab|thrust|uppercut|punch|kick|jab|hook|block|combo|swing|whip|throw|shield|spear|dagger|knife|sword|club|\baxe\b|roar|battlecry|taunt|armada|hurricane|flying|gunplay|firing|reload|pistol|rifle|cast|spell|magic|heal|\baoe\b|disarm|fight_idle/.test(lc))
    return "combat";
  if (/walk|run|sprint|jump|climb|crawl|dodg|strafe|\bturn\b|flip|fall|land|hop|roll|sneak|cover|stand_up|standup|getting_up|fromstomach|hang|wall|swagger|cross_jumps|stumbl|sitting_pose|push|pull/.test(lc))
    return "locomotion";
  return "action";
}
function loops(clean) {
  return /idle|walk(?!ing_to)|running|\brun\b|sprint|sneak|aim|block|channel|crouch|prone|hang|stunned|dance|hiphop|bboy|swagger|breakdance|sitting|praying|crawl|strafe/i.test(clean);
}

function listFbx(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((n) => /\.fbx$/i.test(n)).map((n) => join(dir, n));
}

function walkFbx(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walkFbx(full, out);
    else if (/\.fbx$/i.test(name) && !SKIP.test(full)) out.push(full);
  }
  return out;
}

// Dedupe by cleaned slug (case-insensitive). `rank` breaks ties: extracted uploads
// (clean slugs, no timestamp) beat root attached_assets re-uploads.
function ingestClip(newest, path, rank) {
  const base = basename(path);
  const clean = slug(stripTimestamp(base));
  if (!clean) return;
  const tsm = base.match(/_([0-9]{10,})\.fbx$/i);
  const ts = tsm ? Number(tsm[1]) : 0;
  const key = clean.toLowerCase();
  const prev = newest.get(key);
  if (!prev || rank > prev.rank || (rank === prev.rank && ts > prev.ts)) {
    newest.set(key, { path, ts, clean, rank });
  }
}

// Union extracted/uploads (primary) + root attached_assets (fallback).
function dedupeAll() {
  const newest = new Map();
  for (const p of walkFbx(EXTRACTED_UPLOADS)) ingestClip(newest, p, 2);
  for (const p of listFbx(ATTACHED).filter((fp) => !SKIP.test(fp))) ingestClip(newest, p, 1);
  return [...newest.values()].sort((a, b) => a.clean.localeCompare(b.clean));
}

// ── SCAN phase (read-only) ───────────────────────────────────────────────────
// Print pure JSON to stdout (logs go to stderr) so the admin pipeline can list
// every clip with its resolved category + loop flag before importing.
function doScan() {
  const overrides = loadOverrides();
  const clips = dedupeAll().map(({ clean, ts }) => ({
    clean,
    name: humanize(clean),
    category: categorize(clean, overrides),
    suggested: categorize(clean, undefined),
    loop: loops(clean),
    overridden: Boolean(overrides[clean.toLowerCase()]),
    ts,
  }));
  process.stdout.write(JSON.stringify({ clips }));
}

// ── COPY phase ───────────────────────────────────────────────────────────────
function doCopy() {
  // Clean only the staging tree — never wipe baked JSON (incremental re-bake).
  rmSync(UPLOADS_DIR, { recursive: true, force: true });

  const overrides = loadOverrides();
  let copied = 0;
  const counts = {};
  for (const { path, clean } of dedupeAll()) {
    const cat = categorize(clean, overrides);
    const destDir = join(UPLOADS_DIR, cat);
    mkdirSync(destDir, { recursive: true });
    copyFileSync(path, join(destDir, `${clean}.fbx`));
    counts[cat] = (counts[cat] || 0) + 1;
    copied++;
  }
  console.log(`[uploads] copied ${copied} unique clips:`, counts);
}

// ── GEN phase ────────────────────────────────────────────────────────────────
function walkJson(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walkJson(p));
    else if (/\.json$/i.test(name)) out.push(p);
  }
  return out;
}
const VALID_CATS = new Set(["locomotion", "action", "combat", "special"]);

// Parse the entries already committed in OUT_TS so a re-gen is NON-DESTRUCTIVE.
// WHY: the baked clips live in R2; their SOURCE FBX get cleaned out of
// attached_assets over time. A from-scratch scan of the local disk therefore
// only sees whatever was uploaded most recently and would DROP every clip whose
// source is no longer present. Merging the fresh scan over the committed list
// keeps those R2-resident clips alive while still adding/updating new uploads.
const ENTRY_RE =
  /\{\s*name:\s*("(?:[^"\\]|\\.)*")\s*,\s*file:\s*("(?:[^"\\]|\\.)*")\s*,\s*pack:\s*"uploads"\s*,\s*category:\s*("(?:[^"\\]|\\.)*")\s*,\s*loop:\s*(true|false)\s*\}/g;
function readExistingEntries() {
  if (!existsSync(OUT_TS)) return [];
  const src = readFileSync(OUT_TS, "utf8");
  const out = [];
  for (const m of src.matchAll(ENTRY_RE)) {
    const entry = {
      name: JSON.parse(m[1]),
      file: JSON.parse(m[2]).replace(/\\/g, "/"),
      pack: "uploads",
      category: JSON.parse(m[3]),
      loop: m[4] === "true",
    };
    // Drop legacy Windows-path duplicates (category became "combat\\clip" etc.).
    if (!VALID_CATS.has(entry.category) || entry.file.includes("\\")) {
      console.warn(`[uploads] skip invalid existing entry: ${entry.name} (${entry.category})`);
      continue;
    }
    out.push(entry);
  }
  return out;
}

function doGen() {
  const jsons = walkJson(BAKED_UPLOADS).sort();
  const seen = new Set();
  const fresh = jsons.map((p) => {
    const rel = relative(BAKED_UPLOADS, p).replace(/\\/g, "/").replace(/\.json$/i, ""); // <cat>/<clean>
    const parts = rel.split("/");
    const cat = parts[0];
    const clean = parts[parts.length - 1];
    if (!VALID_CATS.has(cat)) {
      console.warn(`[uploads] WARN unexpected category "${cat}" for ${rel} — skipping`);
      return null;
    }
    if (seen.has(rel)) console.warn(`[uploads] WARN duplicate clip path ${rel}`);
    seen.add(rel);
    const file = `/anims/uploads/${rel}.fbx`;
    return { name: humanize(clean), file, pack: "uploads", category: cat, loop: loops(clean) };
  }).filter(Boolean);

  // Merge existing (committed) with fresh (just-baked). Key by category+name so a
  // re-uploaded clip replaces its older same-named entry (e.g. a 25-bone "Walking"
  // supersedes the old "Walking") while genuinely new clips are added and untouched
  // R2-only clips are preserved. Fresh wins on conflict.
  const byKey = new Map();
  const keyOf = (e) => `${e.category}|${e.name.toLowerCase()}`;
  const existing = readExistingEntries();
  for (const e of existing) byKey.set(keyOf(e), e);
  let added = 0, replaced = 0;
  for (const e of fresh) {
    const k = keyOf(e);
    const prev = byKey.get(k);
    if (prev) {
      replaced++;
      if (prev.file !== e.file)
        console.warn(`[uploads] "${e.name}" (${e.category}) now → ${e.file} (was ${prev.file}); re-upload anims/ to R2 so it resolves.`);
    } else added++;
    byKey.set(k, e);
  }
  const entries = [...byKey.values()];

  // stable order: category, then name
  const CAT_ORDER = { locomotion: 0, action: 1, combat: 2, special: 3 };
  entries.sort((a, b) =>
    ((CAT_ORDER[a.category] ?? 99) - (CAT_ORDER[b.category] ?? 99)) || a.name.localeCompare(b.name));
  console.log(`[uploads] merge: ${existing.length} existing + ${fresh.length} baked → ${added} added, ${replaced} updated`);

  const lines = entries.map((e) =>
    `  { name: ${JSON.stringify(e.name)}, file: ${JSON.stringify(e.file)}, pack: "uploads", category: ${JSON.stringify(e.category)}, loop: ${e.loop} },`);
  const ts = `// AUTO-GENERATED by tools/uploads.mjs — do not edit by hand.
// Source: attached_assets/*.fbx → public/anims/uploads/** → baked → here.
// Regenerate: node tools/uploads.mjs copy && node tools/bake-anims.mjs uploads && node tools/uploads.mjs gen
// gen MERGES freshly-baked clips over this committed list (union by category+name,
// fresh wins), so clips whose source FBX is no longer staged are preserved.
import type { AnimationClip } from "./animations";

export const UPLOADED_ANIMS: AnimationClip[] = [
${lines.join("\n")}
];
`;
  writeFileSync(OUT_TS, ts);
  console.log(`[uploads] wrote ${entries.length} entries → ${OUT_TS}`);
}

const cmd = process.argv[2];
if (cmd === "copy") doCopy();
else if (cmd === "gen") doGen();
else if (cmd === "scan") doScan();
else { console.error("usage: node tools/uploads.mjs <copy|gen|scan>"); process.exit(1); }
