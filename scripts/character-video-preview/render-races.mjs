/**
 * Render intro preview videos for every grudge6 baked race (6 × 5 presets).
 *
 *   node scripts/character-video-preview/render-races.mjs
 *   RACE=barbarians node ...          # single race
 *   SKIP_HUMAN=1 node ...             # skip western-kingdoms / human folder
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  RACE_META,
  PRESET_ROLE,
  HERO_TITLES,
  glbPathFor,
} from "./race-meta.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GLB_ROOT = process.env.GLB_ROOT
  ?? "C:/Users/david/Downloads/grudge6-baked-characters";
const PORT = Number(process.env.PREVIEW_PORT ?? "0");
const DURATION = Number(process.env.PREVIEW_DURATION ?? "10");
const FPS = Number(process.env.PREVIEW_FPS ?? "30");
const RACE_FILTER = process.env.RACE?.trim();
const SKIP_HUMAN = process.env.SKIP_HUMAN === "1";

const PRESETS = ["knight", "warrior", "mage", "ranger", "unarmed"];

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
    ".wasm": "application/wasm",
  })[ext] ?? "application/octet-stream";
}

function startServer(rootDir) {
  return new Promise((resolve) => {
    const previewHtml = path.resolve(path.join(__dirname, "preview.html"));
    const assetRoot = path.resolve(rootDir);
    const threeRoot = path.resolve(path.join(__dirname, "..", "node_modules", "three"));
    const server = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url?.split("?")[0] ?? "/");
      let filePath;
      if (url === "/" || url === "/preview.html") filePath = previewHtml;
      else if (url.startsWith("/vendor/three/")) {
        const rel = url.slice("/vendor/three/".length).replace(/^\/+/, "");
        filePath = path.resolve(path.join(threeRoot, rel));
      } else filePath = path.resolve(assetRoot, url.replace(/^\//, ""));
      const under = (base, p) => p === base || p.startsWith(base + path.sep);
      const allowed = filePath === previewHtml || under(assetRoot, filePath) || under(threeRoot, filePath);
      if (!allowed) {
        res.writeHead(403); res.end(); return;
      }
      if (!fs.existsSync(filePath)) {
        res.writeHead(404); res.end(`missing ${url}`); return;
      }
      res.writeHead(200, { "Content-Type": contentType(filePath), "Access-Control-Allow-Origin": "*" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(PORT, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function launchBrowser() {
  const puppeteer = await import("puppeteer");
  if (!process.env.PUPPETEER_SKIP_BROWSER_DOWNLOAD) {
    try {
      const { execSync } = await import("node:child_process");
      execSync("npx puppeteer browsers install chrome", {
        cwd: path.join(__dirname, ".."),
        stdio: "pipe",
        shell: true,
      });
    } catch { /* browser present */ }
  }
  return puppeteer.default.launch({
    headless: true,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-webgl",
      "--hide-scrollbars",
      "--window-size=1280,720",
      "--no-sandbox",
    ],
    defaultViewport: { width: 1280, height: 720 },
  });
}

async function renderOne(page, raceId, preset, port) {
  const meta = RACE_META[raceId];
  if (!meta) throw new Error(`unknown race: ${raceId}`);
  const glb = glbPathFor(raceId, preset);
  const glbAbs = path.join(GLB_ROOT, glb);
  if (!fs.existsSync(glbAbs)) throw new Error(`missing GLB: ${glb}`);

  const title = HERO_TITLES[raceId]?.[preset] ?? `${meta.label} ${preset}`;
  const role = `${meta.label} · ${PRESET_ROLE[preset]}`;
  const outDir = path.join(GLB_ROOT, "previews", meta.folder);
  fs.mkdirSync(outDir, { recursive: true });

  const q = new URLSearchParams({
    glb,
    title,
    role,
    faction: meta.faction,
    accent: meta.accent,
    duration: String(DURATION),
    fps: String(FPS),
  });
  const url = `http://127.0.0.1:${port}/preview.html?${q}`;
  console.log(`  → ${raceId}/${preset}: ${title}`);
  page.on("console", (msg) => {
    if (msg.type() === "error") console.error(`    [page] ${msg.text()}`);
  });
  page.on("pageerror", (err) => console.error(`    [pageerror] ${err.message}`));
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForFunction(
    () => window.__ready === true || window.__error,
    { timeout: 180_000, polling: 200 },
  );
  const err = await page.evaluate(() => window.__error);
  if (err) throw new Error(err);
  await new Promise((r) => setTimeout(r, 800));
  const result = await page.evaluate(() => window.__recordVideo());
  const ext = mimeExt(result.mime);
  const fileName = `${meta.folder}_${preset}.${ext}`;
  const outPath = path.join(outDir, fileName);
  fs.writeFileSync(outPath, Buffer.from(result.bytes));
  const kb = (result.bytes.length / 1024).toFixed(0);
  console.log(`  ✓ ${fileName} (${kb} KB)`);
  return outPath;
}

async function main() {
  if (!fs.existsSync(GLB_ROOT)) {
    console.error(`GLB_ROOT not found: ${GLB_ROOT}`);
    process.exit(1);
  }

  let races = Object.keys(RACE_META);
  if (RACE_FILTER) races = races.filter((r) => r === RACE_FILTER);
  if (SKIP_HUMAN) races = races.filter((r) => r !== "western-kingdoms");
  if (races.length === 0) {
    console.error("No races to render");
    process.exit(1);
  }

  console.log("GRUDGE race character previews");
  console.log(`  source: ${GLB_ROOT}`);
  console.log(`  races:  ${races.join(", ")}`);

  const { server, port } = await startServer(GLB_ROOT);
  console.log(`  preview server: http://127.0.0.1:${port}`);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });

  const byRace = new Map();

  for (const raceId of races) {
    const meta = RACE_META[raceId];
    const outputs = [];
    console.log(`\n[${meta.label}] → previews/${meta.folder}/`);
    for (const preset of PRESETS) {
      try {
        outputs.push(await renderOne(page, raceId, preset, port));
      } catch (err) {
        console.error(`  ✗ ${preset}: ${err.message}`);
      }
    }
    const manifest = {
      generatedAt: new Date().toISOString(),
      race: raceId,
      faction: meta.faction,
      durationSec: DURATION,
      fps: FPS,
      videos: outputs.map((p) => path.relative(GLB_ROOT, p).replace(/\\/g, "/")),
    };
    const manifestPath = path.join(GLB_ROOT, "previews", meta.folder, "manifest.json");
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
    byRace.set(raceId, { ok: outputs.length, total: PRESETS.length });
  }

  await browser.close();
  server.close();

  let ok = 0;
  let total = 0;
  for (const [raceId, { ok: o, total: t }] of byRace) {
    console.log(`  ${raceId}: ${o}/${t}`);
    ok += o;
    total += t;
  }
  console.log(`\nDone — ${ok}/${total} videos`);
  if (ok === 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});