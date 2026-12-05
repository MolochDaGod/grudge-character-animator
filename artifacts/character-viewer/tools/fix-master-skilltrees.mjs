#!/usr/bin/env node
/**
 * Audit + fix for info.grudge-studio.com/api/v1/master-skillTrees.json (3.0.0).
 *
 * What it fixes (deterministic, nothing invented):
 *   1. 51 skills (all of priest, raider, thief, verduror) have no uuid → SKIL- ids in the
 *      same {PREFIX}-{TIMESTAMP}-{SEQ hex}-{HASH} format, continuing the existing sequence.
 *   2. Icons: info.grudge-studio.com does not serve /icons/* (every path falls through to
 *      the HTML app). The images live on assets.grudge-studio.com, but under two roots:
 *      /game-assets/icons/... has everything except the verduror art, /icons/... has
 *      everything except Paladinskill_23. Each skill gets `iconAbs`, a checked absolute
 *      URL, and icon/iconUrl are made the same path (4 skills had them disagreeing; the
 *      class-specific iconUrl art is kept when it resolves).
 *   3. verduror.graph has no `branches` array (the other 7 classes do) → built from its nodes.
 *   4. version → 3.0.1, generated → now, totals recomputed.
 * What it only reports (needs a design call, so it is left as is):
 *   - skills whose effect text disagrees with bonus × maxPoints.
 *
 * Usage:
 *   node fix-master-skilltrees.mjs [in.json|URL] [out.json]
 *   (default input: the live URL; default output: master-skillTrees.fixed.json)
 */
import { readFileSync, writeFileSync } from "node:fs";

const SRC = process.argv[2] || "https://info.grudge-studio.com/api/v1/master-skillTrees.json";
const OUT = process.argv[3] || "master-skillTrees.fixed.json";
const ICON_ROOTS = ["https://assets.grudge-studio.com/game-assets", "https://assets.grudge-studio.com"];
const BRANCH_COLORS = {
  Core: { stroke: "#fbbf24", fill: "rgba(251,191,36,0.25)" },
  Path: { stroke: "#64748b", fill: "rgba(100,116,139,0.2)" },
  Left: { stroke: "#f97316", fill: "rgba(249,115,22,0.2)" },
  Right: { stroke: "#6366f1", fill: "rgba(99,102,241,0.2)" },
  Center: { stroke: "#22c55e", fill: "rgba(34,197,94,0.2)" },
};

const fnv = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).toUpperCase().padStart(8, "0"); };

async function isImage(url) {
  try {
    const r = await fetch(url, { method: "GET" });
    return r.ok && (r.headers.get("content-type") || "").startsWith("image");
  } catch { return false; }
}

export async function fixSkillTrees(j, check = isImage) {
  const report = { uuidsAdded: [], iconFixes: [], iconUnresolved: [], branchesAdded: [], effectMismatch: [] };
  const all = Object.entries(j.skillTrees).flatMap(([cls, t]) => t.tiers.flatMap((ti) => ti.skills.map((s) => ({ cls, s }))));

  // 1. uuids
  let seq = Math.max(0, ...all.map(({ s }) => (s.uuid ? parseInt(s.uuid.split("-")[2], 16) : 0)));
  for (const { cls, s } of all) {
    if (s.uuid) continue;
    seq += 1;
    s.uuid = `SKIL-20261205000000-${seq.toString(16).toUpperCase().padStart(6, "0")}-${fnv(`${cls}:${s.id}`)}`;
    report.uuidsAdded.push(`${cls}/${s.id} ${s.uuid}`);
  }

  // 2. icons
  const cache = new Map();
  const resolve = async (path) => {
    if (!path) return null;
    if (cache.has(path)) return cache.get(path);
    let hit = null;
    for (const root of ICON_ROOTS) if (await check(root + path)) { hit = root + path; break; }
    cache.set(path, hit);
    return hit;
  };
  for (const { cls, s } of all) {
    const prefer = [s.iconUrl, s.icon].filter((p, i, a) => p && a.indexOf(p) === i);
    let chosen = null, abs = null;
    for (const p of prefer) { abs = await resolve(p); if (abs) { chosen = p; break; } }
    if (!abs) { report.iconUnresolved.push(`${cls}/${s.id} ${prefer.join(" | ")}`); continue; }
    if (s.icon !== chosen || s.iconUrl !== chosen) report.iconFixes.push(`${cls}/${s.id}: ${s.icon} / ${s.iconUrl} → ${chosen}`);
    s.icon = chosen; s.iconUrl = chosen; s.iconAbs = abs;
  }

  // 3. missing graph branches
  for (const [cls, t] of Object.entries(j.skillTrees)) {
    const g = t.graph;
    if (!g || Array.isArray(g.branches)) continue;
    const names = [...new Set(g.nodes.map((n) => n.branch))];
    g.branches = names.map((name) => ({ name, color: BRANCH_COLORS[name] ?? BRANCH_COLORS.Path, nodeCount: g.nodes.filter((n) => n.branch === name).length }));
    for (const n of g.nodes) if (!n.branchColor) n.branchColor = BRANCH_COLORS[n.branch] ?? BRANCH_COLORS.Path;
    g.totalNodes = g.nodes.length;
    report.branchesAdded.push(`${cls}: ${names.join(", ")}`);
  }

  // report-only: effect text vs bonus × ranks
  for (const { cls, s } of all) {
    const m = (s.effect || "").match(/([+-]?\d+(?:\.\d+)?)%/);
    const b = s.bonuses ? Object.values(s.bonuses) : [];
    if (m && b.length === 1 && s.maxPoints && Math.abs(Math.abs(+m[1]) - b[0] * s.maxPoints) > 0.01)
      report.effectMismatch.push(`${cls}/${s.id}: "${s.effect}" vs ${Object.keys(s.bonuses)[0]} ${b[0]} × ${s.maxPoints} ranks = ${+(b[0] * s.maxPoints).toFixed(2)}`);
  }

  j.version = "3.0.1";
  j.generated = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  j.totalClasses = Object.keys(j.skillTrees).length;
  j.totalSkills = all.length;
  j.iconNote = "iconAbs is a checked absolute URL. Relative icon paths are not served by info.grudge-studio.com; resolve them against assets.grudge-studio.com/game-assets (or assets.grudge-studio.com for verduror art).";
  return { json: j, report };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("fix-master-skilltrees.mjs")) {
  const raw = /^https?:/.test(SRC) ? await (await fetch(SRC)).text() : readFileSync(SRC, "utf8");
  const { json, report } = await fixSkillTrees(JSON.parse(raw));
  writeFileSync(OUT, JSON.stringify(json, null, 2) + "\n");
  writeFileSync(OUT.replace(/\.json$/, "") + ".report.json", JSON.stringify(report, null, 2) + "\n");
  console.log(`wrote ${OUT}: ${report.uuidsAdded.length} uuids, ${report.iconFixes.length} icon fixes, ${report.iconUnresolved.length} unresolved icons, branches: ${report.branchesAdded.join("; ") || "none"}, ${report.effectMismatch.length} effect mismatches reported`);
}
