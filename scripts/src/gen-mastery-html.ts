/**
 * Generate the self-contained, shareable Weapons-Mastery spec page
 * (`mastery.html`) from the SAME pure game-content defs the in-app talent tree
 * uses (`lib/game-content/src/mastery.ts`). Because both the React panel and
 * this HTML render from MASTERY_TREES / MASTERY_BONUS_DEFS, the two can never
 * drift — a staleness gate (`validate-mastery-html`) re-runs this renderer and
 * fails CI if the committed file is out of date.
 *
 * Output: artifacts/grudge-game/public/mastery.html → served at /game/mastery.html.
 *
 * Run after editing mastery.ts:
 *
 *     pnpm --filter @workspace/scripts run gen-mastery-html
 */
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  MASTERY_TREES,
  MASTERY_BONUS_DEFS,
  MASTERY_POOL_CAP,
  type MasteryNode,
  type MasteryTree,
} from "@workspace/game-content";

const REPO_ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
export const OUTPUT = join(REPO_ROOT, "artifacts/grudge-game/public/mastery.html");

// Star-chart geometry — identical mapping to the React MasteryTree component so
// the shared page and the in-app chart line up visually.
const COL_X = ["18%", "50%", "82%"];
const TIER_Y = ["10%", "30%", "50%", "70%", "90%"];
const CHART_HEIGHT = 360;

function pos(node: MasteryNode): { x: string; y: string } {
  return { x: COL_X[node.col] ?? "50%", y: TIER_Y[node.tier] ?? "50%" };
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEdges(tree: MasteryTree): string {
  const center: Record<string, { x: string; y: string }> = {};
  for (const n of tree.nodes) center[n.id] = pos(n);
  const lines: string[] = [];
  for (const n of tree.nodes) {
    for (const link of n.links) {
      const a = center[n.id];
      const b = center[link];
      if (!a || !b) continue;
      lines.push(
        `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${tree.color}55" stroke-width="1.5" stroke-dasharray="4 4"/>`,
      );
    }
  }
  return `<svg class="edges" width="100%" height="100%">${lines.join("")}</svg>`;
}

function renderNode(tree: MasteryTree, node: MasteryNode): string {
  const p = pos(node);
  const size = node.signature ? 64 : 52;
  const sig = node.signature
    ? `<span class="sig" style="color:${tree.color}">Signature</span>`
    : "";
  return `
    <div class="node" style="left:${p.x};top:${p.y};width:${size}px">
      <div class="orb${node.signature ? " orb-sig" : ""}" style="width:${size}px;height:${size}px;border-color:${tree.color};box-shadow:0 0 10px ${tree.color}55">
        <span class="ranks" style="color:${tree.color}">${node.maxRanks}</span>
      </div>
      <div class="nlabel">${esc(node.label)}</div>
      <div class="ndesc">${esc(node.description)}</div>
      <div class="nmeta">${node.reqPoints > 0 ? `req ${node.reqPoints} pts` : "no requirement"}</div>
      ${sig}
    </div>`;
}

function renderTree(tree: MasteryTree): string {
  return `
  <section class="tree" id="tree-${tree.id}">
    <header class="tree-head" style="border-color:${tree.color}">
      <h2 style="color:${tree.color}">${esc(tree.label)}</h2>
      <p>${esc(tree.tagline)}</p>
      <div class="tree-cap">Fully fills at <strong>${tree.maxPoints}</strong> points</div>
    </header>
    <div class="chart" style="height:${CHART_HEIGHT}px;background:radial-gradient(circle at 50% 38%, ${tree.color}14, transparent 70%)">
      ${renderEdges(tree)}
      ${tree.nodes.map((n) => renderNode(tree, n)).join("")}
    </div>
  </section>`;
}

function renderBonusLegend(): string {
  const rows = Object.values(MASTERY_BONUS_DEFS)
    .map(
      (d) => `
      <tr>
        <td>${esc(d.label)}</td>
        <td><code>${esc(d.statKey)}</code></td>
        <td>${d.mode === "mult" ? "multiplicative" : "additive (pts)"}</td>
        <td>+${d.perRank}% / rank</td>
      </tr>`,
    )
    .join("");
  return `
  <section class="legend">
    <h2>Combat Bonuses</h2>
    <p>Every talent grants a generic passive that folds straight into the character stat engine. Bonuses sum across all weapon trees.</p>
    <table>
      <thead><tr><th>Bonus</th><th>Stat key</th><th>Mode</th><th>Per rank</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </section>`;
}

export function renderMasteryHtml(): string {
  const trees = MASTERY_TREES.map(renderTree).join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>GRUDGE — Weapons Mastery</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
:root{
  --bg:#0a0705;--panel:#140d08;--card:#1e1510;--border:#3a2a1a;--border2:#7a5c1e;
  --gold:#d4a400;--muted:#9b7d52;--dim:#6b5535;--text:#e7d8be;
  --font:'Cinzel',Georgia,serif;--font-body:system-ui,-apple-system,sans-serif;
  --font-mono:'JetBrains Mono',ui-monospace,monospace;
}
body{font-family:var(--font-body);background:var(--bg);color:var(--text);line-height:1.55;padding:32px 20px 64px;max-width:1180px;margin:0 auto}
h1{font-family:var(--font);font-size:34px;color:var(--gold);letter-spacing:1px}
h2{font-family:var(--font);letter-spacing:.5px}
.lede{color:var(--muted);font-size:14px;margin:6px 0 24px;max-width:760px}
.rules{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:32px}
.rule{background:var(--panel);border:1px solid var(--border);border-radius:10px;padding:12px 16px;min-width:150px}
.rule strong{display:block;font-family:var(--font);font-size:22px;color:var(--gold)}
.rule span{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:1px}
.trees{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:20px}
.tree{background:var(--panel);border:1px solid var(--border);border-radius:12px;overflow:hidden}
.tree-head{padding:14px 16px;border-bottom:2px solid var(--border)}
.tree-head h2{font-size:19px}
.tree-head p{font-size:12px;color:var(--muted);margin-top:2px}
.tree-cap{font-size:11px;color:var(--dim);margin-top:6px;font-family:var(--font-mono)}
.chart{position:relative;margin:8px}
.edges{position:absolute;inset:0;pointer-events:none}
.node{position:absolute;transform:translate(-50%,-50%);text-align:center}
.orb{border:2px solid var(--border2);border-radius:12px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#1e1510,#120c07);margin:0 auto;position:relative}
.orb-sig{border-radius:50%}
.orb .ranks{font-family:var(--font-mono);font-weight:700;font-size:13px}
.nlabel{font-family:var(--font);font-size:11px;margin-top:8px;color:var(--text);line-height:1.2}
.ndesc{font-size:10px;color:var(--gold);margin-top:2px}
.nmeta{font-size:9px;color:var(--dim);font-family:var(--font-mono)}
.sig{font-size:9px;text-transform:uppercase;letter-spacing:1px;font-weight:700}
.legend{margin-top:40px;background:var(--panel);border:1px solid var(--border);border-radius:12px;padding:18px 20px}
.legend p{color:var(--muted);font-size:13px;margin:6px 0 14px;max-width:720px}
.legend table{width:100%;border-collapse:collapse;font-size:13px}
.legend th{text-align:left;color:var(--muted);font-size:11px;text-transform:uppercase;letter-spacing:1px;padding:6px 10px;border-bottom:1px solid var(--border)}
.legend td{padding:8px 10px;border-bottom:1px solid var(--border)}
.legend code{font-family:var(--font-mono);color:var(--gold);font-size:12px}
footer{margin-top:36px;color:var(--dim);font-size:11px;text-align:center}
</style>
</head>
<body>
  <h1>Weapons Mastery</h1>
  <p class="lede">A point-allocation talent tree per weapon type. Spend a shared mastery pool — one point per character level — across any of the ${MASTERY_TREES.length} trees. Generic passive bonuses fold directly into your combat stats, so you can fully master a few weapons but never all of them. This page is generated from the same shipped defs as the in-game tree.</p>
  <div class="rules">
    <div class="rule"><strong>${MASTERY_POOL_CAP}</strong><span>Shared pool cap</span></div>
    <div class="rule"><strong>1 / level</strong><span>Points earned</span></div>
    <div class="rule"><strong>${MASTERY_TREES.length}</strong><span>Weapon trees</span></div>
    <div class="rule"><strong>1 / 3 / 5</strong><span>Ranks per node</span></div>
  </div>
  <div class="trees">
${trees}
  </div>
  ${renderBonusLegend()}
  <footer>Generated from lib/game-content/src/mastery.ts · do not hand-edit — run <code>pnpm --filter @workspace/scripts run gen-mastery-html</code></footer>
</body>
</html>
`;
}

function main(): void {
  const html = renderMasteryHtml().replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  writeFileSync(OUTPUT, html, "utf8");
  console.log(`[mastery-html] wrote ${MASTERY_TREES.length} trees → artifacts/grudge-game/public/mastery.html`);
}

// Only write when invoked directly (so the validator can import the renderer).
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
