/**
 * Render intro preview videos for Western Kingdoms (human) baked GLBs.
 * Uses Three.js (scene/loaders/animation) + Puppeteer MediaRecorder capture.
 *
 *   node scripts/character-video-preview/render-humans.mjs
 *   GLB_ROOT="C:/path/to/grudge6-baked-characters" node ...
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GLB_ROOT = process.env.GLB_ROOT
  ?? "C:/Users/david/Downloads/grudge6-baked-characters";
const OUT_DIR = path.join(GLB_ROOT, "previews", "human");
const PORT = Number(process.env.PREVIEW_PORT ?? "0");
const DURATION = Number(process.env.PREVIEW_DURATION ?? "10");
const FPS = Number(process.env.PREVIEW_FPS ?? "30");

const HUMANS = [
  { file: "western-kingdoms_knight.glb", title: "Sir Aldric Valorheart", role: "Human Warrior · Full Plate & Sword", preset: "Knight" },
  { file: "western-kingdoms_warrior.glb", title: "Crusade Champion", role: "Human Warrior · Chainmail & Axe", preset: "Warrior" },
  { file: "western-kingdoms_mage.glb", title: "Archmage Elara Brightspire", role: "Human Mage · Holy Staff", preset: "Mage" },
  { file: "western-kingdoms_ranger.glb", title: "Kael Shadowblade", role: "Human Ranger · Longbow", preset: "Ranger" },
  { file: "western-kingdoms_unarmed.glb", title: "Western Kingdoms Recruit", role: "Human · Unarmed Bip001 Base", preset: "Unarmed" },
];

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

async function renderOne(page, spec, port) {
  const q = new URLSearchParams({
    glb: `characters/${spec.file}`,
    title: spec.title,
    role: spec.role,
    faction: "The Crusade · Western Kingdoms",
    duration: String(DURATION),
    fps: String(FPS),
  });
  const url = `http://127.0.0.1:${port}/preview.html?${q}`;
  console.log(`  → ${spec.preset}: ${url}`);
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
  const outPath = path.join(OUT_DIR, `human_${spec.preset.toLowerCase()}.${ext}`);
  fs.writeFileSync(outPath, Buffer.from(result.bytes));
  const kb = (result.bytes.length / 1024).toFixed(0);
  console.log(`  ✓ ${outPath} (${kb} KB)`);
  return outPath;
}

async function main() {
  if (!fs.existsSync(GLB_ROOT)) {
    console.error(`GLB_ROOT not found: ${GLB_ROOT}`);
    process.exit(1);
  }
  fs.mkdirSync(OUT_DIR, { recursive: true });

  console.log(`GRUDGE human character previews`);
  console.log(`  source: ${GLB_ROOT}`);
  console.log(`  output: ${OUT_DIR}`);

  const { server, port } = await startServer(GLB_ROOT);
  console.log(`  preview server: http://127.0.0.1:${port}`);
  const browser = await launchBrowser();
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 720 });

  const outputs = [];
  for (const spec of HUMANS) {
    try {
      outputs.push(await renderOne(page, spec, port));
    } catch (err) {
      console.error(`  ✗ ${spec.preset}: ${err.message}`);
    }
  }

  await browser.close();
  server.close();

  const manifest = {
    generatedAt: new Date().toISOString(),
    race: "western-kingdoms",
    faction: "human / crusade",
    durationSec: DURATION,
    fps: FPS,
    videos: outputs.map((p) => path.relative(GLB_ROOT, p)),
  };
  fs.writeFileSync(path.join(OUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`\nDone — ${outputs.length}/${HUMANS.length} videos in ${OUT_DIR}`);
  if (outputs.length === 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});