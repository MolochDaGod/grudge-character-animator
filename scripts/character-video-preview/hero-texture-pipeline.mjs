/**
 * AI texture tools for Warlord prefab GLBs — face/weapon/armor polish via Meshy.
 *
 * Commands:
 *   node hero-texture-pipeline.mjs card <hero-id>     # 2D reference card (emblem + lore) for --image-url
 *   node hero-texture-pipeline.mjs prompt <hero-id>   # print retexture prompt
 *   node hero-texture-pipeline.mjs retexture <hero-id> [--dry-run] [--hd] [--face-only]
 *
 * Requires MESHY_API_KEY for retexture. Cards land in refs/hero-cards/<id>.png
 * Retexture output: prefabs-enhanced/<id>.glb (+ maps in same folder)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HERO_BY_ID, HEROES, retexturePrompt, FACTION_STYLE, RACE_EMBLEM } from "./hero-meta.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const GLB_ROOT = process.env.GLB_ROOT ?? "C:/Users/david/Downloads/grudge6-baked-characters";
const EMBLEM_DIR = path.join(REPO_ROOT, "artifacts/grudge-game/public/assets/emblems");
const CARD_DIR = path.join(GLB_ROOT, "refs/hero-cards");
const OUT_DIR = path.join(GLB_ROOT, "prefabs-enhanced");
const API = "https://api.meshy.ai/openapi/v1/retexture";

const GRUDGE_SUFFIX =
  "grim dark-fantasy, battle-worn matte PBR, blackened iron, ember-gold #c5a059 accents, no cartoon gloss";

async function buildHeroCard(hero) {
  const sharp = (await import("sharp")).default;
  fs.mkdirSync(CARD_DIR, { recursive: true });
  const W = 512;
  const H = 768;
  const fac = FACTION_STYLE[hero.faction];
  const emblemFile = RACE_EMBLEM[hero.raceId];
  const emblemPath = emblemFile ? path.join(EMBLEM_DIR, emblemFile) : null;

  const bg = await sharp({
    create: { width: W, height: H, channels: 4, background: { r: 8, g: 8, b: 14, alpha: 1 } },
  }).png().toBuffer();

  let img = sharp(bg);
  const composites = [];

  if (emblemPath && fs.existsSync(emblemPath)) {
    const emblem = await sharp(emblemPath).resize(200, 200).png().toBuffer();
    composites.push({ input: emblem, top: 80, left: Math.floor((W - 200) / 2) });
  }

  const svg = `
    <svg width="${W}" height="${H}">
      <style>
        .name { fill: #f8fafc; font: bold 28px Georgia, serif; }
        .title { fill: ${fac.accent}; font: italic 18px Georgia, serif; }
        .meta { fill: #94a3b8; font: 14px sans-serif; }
        .lore { fill: #cbd5e1; font: 13px Georgia, serif; }
      </style>
      <text x="32" y="340" class="name">${escapeXml(hero.name)}</text>
      <text x="32" y="370" class="title">${escapeXml(hero.title)}</text>
      <text x="32" y="400" class="meta">${escapeXml(hero.classId.toUpperCase())} · ${escapeXml(hero.weapon)}</text>
      <text x="32" y="430" class="meta">${escapeXml(fac.name)}</text>
      <foreignObject x="32" y="460" width="448" height="260">
        <div xmlns="http://www.w3.org/1999/xhtml" style="color:#cbd5e1;font:13px Georgia,serif;line-height:1.45">
          ${escapeXml(hero.lore)}
        </div>
      </foreignObject>
    </svg>`;

  composites.push({ input: Buffer.from(svg), top: 0, left: 0 });
  const outPath = path.join(CARD_DIR, `${hero.id}.png`);
  await img.composite(composites).png().toFile(outPath);
  console.log(`[card] ${outPath}`);
  return outPath;
}

function escapeXml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

async function toDataUri(absPath) {
  const buf = fs.readFileSync(absPath);
  if (buf.byteLength > 12 * 1024 * 1024) throw new Error("GLB too large to inline — host publicly");
  return `data:application/octet-stream;base64,${buf.toString("base64")}`;
}

async function meshyRetexture(hero, opts) {
  const key = process.env.MESHY_API_KEY;
  if (!key && !opts.dryRun) {
    console.error("Set MESHY_API_KEY to run retexture (or use --dry-run)");
    process.exit(1);
  }

  const srcGlb = path.join(GLB_ROOT, "prefabs", `${hero.id}.glb`);
  if (!fs.existsSync(srcGlb)) throw new Error(`missing ${srcGlb}`);

  const cardPath = path.join(CARD_DIR, `${hero.id}.png`);
  if (!fs.existsSync(cardPath)) await buildHeroCard(hero);

  let prompt = retexturePrompt(hero);
  if (opts.faceOnly) {
    prompt = `focus on face and head skin: ${prompt}, subtle weapon metal wear only`;
  }
  prompt = `${prompt}, ${GRUDGE_SUFFIX}`.slice(0, 600);

  const cardBuf = fs.readFileSync(cardPath);
  const imageUrl = `data:image/png;base64,${cardBuf.toString("base64")}`;

  const body = {
    ai_model: "meshy-6",
    enable_pbr: true,
    enable_original_uv: true,
    remove_lighting: true,
    hd_texture: !!opts.hd,
    target_formats: ["glb"],
    image_style_url: imageUrl,
    text_style_prompt: prompt,
    model_url: await toDataUri(srcGlb),
  };

  if (opts.dryRun) {
    console.log(JSON.stringify({ ...body, model_url: "[inline glb]", image_style_url: "[inline card png]" }, null, 2));
    return;
  }

  fs.mkdirSync(path.join(OUT_DIR, hero.id), { recursive: true });
  const res = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Meshy ${res.status}: ${await res.text()}`);
  const { result } = await res.json();
  const taskId = result;
  console.log(`[meshy] task ${taskId} — polling…`);

  const deadline = Date.now() + 12 * 60_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 6000));
    const poll = await fetch(`${API}/${taskId}`, { headers: { Authorization: `Bearer ${key}` } });
    const data = await poll.json();
    const st = data.status ?? data.result?.status;
    console.log(`  status: ${st}`);
    if (st === "SUCCEEDED" || st === "succeeded") {
      const glbUrl = data.model_urls?.glb ?? data.result?.model_urls?.glb;
      if (!glbUrl) throw new Error("No GLB URL in response");
      const glbRes = await fetch(glbUrl);
      const outGlb = path.join(OUT_DIR, `${hero.id}.glb`);
      fs.writeFileSync(outGlb, Buffer.from(await glbRes.arrayBuffer()));
      fs.writeFileSync(path.join(OUT_DIR, hero.id, "task.json"), JSON.stringify(data, null, 2));
      console.log(`[meshy] ✓ ${outGlb}`);
      return outGlb;
    }
    if (st === "FAILED" || st === "failed") throw new Error(JSON.stringify(data));
  }
  throw new Error("Meshy timeout");
}

async function main() {
  const [cmd, heroId, ...rest] = process.argv.slice(2);
  const opts = {
    dryRun: rest.includes("--dry-run"),
    hd: rest.includes("--hd"),
    faceOnly: rest.includes("--face-only"),
  };

  if (cmd === "all-cards") {
    for (const h of HEROES) await buildHeroCard(h);
    console.log(`\n${HEROES.length} cards in ${CARD_DIR}`);
    return;
  }

  const hero = HERO_BY_ID[heroId];
  if (!hero) {
    console.log(`Usage:
  node hero-texture-pipeline.mjs card <hero-id>
  node hero-texture-pipeline.mjs prompt <hero-id>
  node hero-texture-pipeline.mjs retexture <hero-id> [--dry-run] [--hd] [--face-only]
  node hero-texture-pipeline.mjs all-cards

Hero ids: ${HEROES.map((h) => h.id).join(", ")}`);
    process.exit(cmd ? 1 : 0);
  }

  if (cmd === "card") await buildHeroCard(hero);
  else if (cmd === "prompt") console.log(retexturePrompt(hero));
  else if (cmd === "retexture") await meshyRetexture(hero, opts);
  else {
    console.error(`Unknown command: ${cmd}`);
    process.exit(1);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });