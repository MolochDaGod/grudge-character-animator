/**
 * Render cinematic hero intro videos for all 24 Warlord prefab GLBs.
 *
 *   node scripts/character-video-preview/render-heroes.mjs
 *   HERO=sir-aldric-valorheart node ...
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HEROES, HERO_BY_ID, FACTION_STYLE, RACE_EMBLEM, heroGlbPath } from "./hero-meta.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const GLB_ROOT = process.env.GLB_ROOT ?? "C:/Users/david/Downloads/grudge6-baked-characters";
const EMBLEM_SRC = path.join(REPO_ROOT, "artifacts/grudge-game/public/assets/emblems");
const EMBLEM_DST = path.join(GLB_ROOT, "refs/emblems");
const OUT_DIR = path.join(GLB_ROOT, "previews/heroes");
const PORT = Number(process.env.PREVIEW_PORT ?? "0");
const DURATION = Number(process.env.PREVIEW_DURATION ?? "12");
const FPS = Number(process.env.PREVIEW_FPS ?? "30");
const HERO_FILTER = process.env.HERO?.trim();

function ensureEmblems() {
  fs.mkdirSync(EMBLEM_DST, { recursive: true });
  if (!fs.existsSync(EMBLEM_SRC)) return;
  for (const f of fs.readdirSync(EMBLEM_SRC)) {
    if (!f.endsWith(".webp")) continue;
    const dest = path.join(EMBLEM_DST, f);
    if (!fs.existsSync(dest)) fs.copyFileSync(path.join(EMBLEM_SRC, f), dest);
  }
}

function mimeExt(mime) {
  return mime.includes("webm") ? "webm" : "mp4";
}

function contentType(p) {
  const ext = path.extname(p).toLowerCase();
  return ({
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".glb": "model/gltf-binary",
    ".json": "application/json",
    ".webp": "image/webp",
    ".wasm": "application/wasm",
  })[ext] ?? "application/octet-stream";
}

function startServer(rootDir) {
  return new Promise((resolve) => {
    const previewHtml = path.resolve(path.join(__dirname, "preview-hero.html"));
    const assetRoot = path.resolve(rootDir);
    const threeRoot = path.resolve(path.join(__dirname, "..", "node_modules", "three"));
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url?.split("?")[0] ?? "/");
      let filePath;
      if (url === "/" || url === "/preview-hero.html") filePath = previewHtml;
      else if (url.startsWith("/vendor/three/")) {
        filePath = path.resolve(path.join(threeRoot, url.slice("/vendor/three/".length).replace(/^\/+/, "")));
      } else filePath = path.resolve(assetRoot, url.replace(/^\//, ""));
      const under = (base, p) => p === base || p.startsWith(base + path.sep);
      const allowed = filePath === previewHtml || under(assetRoot, filePath) || under(threeRoot, filePath);
      if (!allowed) { res.writeHead(403); res.end(); return; }
      if (!fs.existsSync(filePath)) { res.writeHead(404); res.end(`missing ${url}`); return; }
      res.writeHead(200, { "Content-Type": contentType(filePath), "Access-Control-Allow-Origin": "*" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(PORT, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function launchBrowser() {
  const puppeteer = await import("puppeteer");
  return puppeteer.default.launch({
    headless: true,
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--hide-scrollbars", "--window-size=1280,720", "--no-sandbox"],
    defaultViewport: { width: 1280, height: 720 },
  });
}

async function renderOne(page, hero, port) {
  const glb = heroGlbPath(hero.id);
  if (!fs.existsSync(path.join(GLB_ROOT, glb))) throw new Error(`missing ${glb}`);
  const fac = FACTION_STYLE[hero.faction];
  const raceEmblem = RACE_EMBLEM[hero.raceId];
  const q = new URLSearchParams({
    glb,
    title: hero.name,
    epithet: hero.title,
    role: `${hero.classId} · ${hero.weapon}`,
    faction: fac.name,
    lore: hero.lore,
    accent: fac.accent,
    emblem: raceEmblem ? `refs/emblems/${raceEmblem}` : "",
    stars: String(hero.stars),
    duration: String(DURATION),
    fps: String(FPS),
  });
  const url = `http://127.0.0.1:${port}/preview-hero.html?${q}`;
  console.log(`  → ${hero.id}`);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForFunction(() => window.__ready === true || window.__error, { timeout: 180_000, polling: 200 });
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  await new Promise((r) => setTimeout(r, 600));
  const result = await page.evaluate(() => window.__recordVideo());
  const ext = mimeExt(result.mime);
  const outPath = path.join(OUT_DIR, `${hero.id}.${ext}`);
  fs.writeFileSync(outPath, Buffer.from(result.bytes));
  console.log(`  ✓ ${hero.id}.${ext} (${(result.bytes.length / 1024).toFixed(0)} KB)`);
  return outPath;
}

async function main() {
  ensureEmblems();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const heroes = HERO_FILTER ? [HERO_BY_ID[HERO_FILTER]].filter(Boolean) : HEROES;
  if (heroes.length === 0) {
    console.error(HERO_FILTER ? `Unknown hero: ${HERO_FILTER}` : "No heroes");
    process.exit(1);
  }

  console.log("GRUDGE hero intro videos");
  console.log(`  source: ${GLB_ROOT}`);
  console.log(`  output: ${OUT_DIR}`);
  console.log(`  count:  ${heroes.length}`);

  const { server, port } = await startServer(GLB_ROOT);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });

  const outputs = [];
  for (const hero of heroes) {
    try {
      outputs.push(await renderOne(page, hero, port));
    } catch (err) {
      console.error(`  ✗ ${hero.id}: ${err.message}`);
    }
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    kind: "hero-intros",
    durationSec: DURATION,
    fps: FPS,
    heroes: heroes.map((h) => ({
      id: h.id,
      name: h.name,
      title: h.title,
      raceId: h.raceId,
      classId: h.classId,
      faction: h.faction,
      stars: h.stars,
      video: outputs.find((p) => p.includes(h.id))
        ? path.relative(GLB_ROOT, outputs.find((p) => p.includes(h.id))).replace(/\\/g, "/")
        : null,
    })),
  };
  fs.writeFileSync(path.join(OUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));

  await browser.close();
  server.close();
  console.log(`\nDone — ${outputs.length}/${heroes.length} hero intros`);
  if (outputs.length === 0) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });