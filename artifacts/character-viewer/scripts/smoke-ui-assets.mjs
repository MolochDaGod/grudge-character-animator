#!/usr/bin/env node
/**
 * Smoke-test lightweight UI assets (emblems, class-emblems) on a deployed host.
 * Fails if any URL returns non-image content (SPA catch-all HTML) or 404.
 *
 * Usage:
 *   node scripts/smoke-ui-assets.mjs
 *   node scripts/smoke-ui-assets.mjs https://character.grudge-studio.com
 *   node scripts/smoke-ui-assets.mjs --local   # after `pnpm serve`
 */

const CDN = "https://assets.grudge-studio.com";
const DEFAULT_HOST = process.env.SMOKE_HOST ?? CDN;
const LOCAL_HOST = "http://127.0.0.1:24811";

const args = process.argv.slice(2);
const host = args.includes("--local")
  ? LOCAL_HOST
  : (args.find((a) => a.startsWith("http")) ?? DEFAULT_HOST).replace(/\/$/, "");

const PATHS = [
  "/assets/emblems/crusade.webp",
  "/assets/emblems/fabled.webp",
  "/assets/emblems/legion.webp",
  "/assets/emblems/human.webp",
  "/assets/emblems/barbarian.webp",
  "/assets/class-emblems/mage.webp",
  "/assets/class-emblems/warrior.webp",
  "/assets/ui/panel-frame.png",
  "/assets/skills/skillsicons/fire/FireMage_28.png",
  "/icons/496_rpg_icons/W_Fist001.png",
];

const IMAGE_TYPES = new Set([
  "image/webp",
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/svg+xml",
]);

let failed = 0;

for (const path of PATHS) {
  const url = `${host}${path}`;
  try {
    const res = await fetch(url, { method: "HEAD", redirect: "follow" });
    const ct = (res.headers.get("content-type") ?? "").split(";")[0].trim();
    const ok = res.ok && IMAGE_TYPES.has(ct);
    if (ok) {
      console.log(`OK  ${path} (${ct})`);
    } else {
      failed++;
      console.error(`FAIL ${path} — ${res.status} ${ct || "(no content-type)"}`);
      if (ct.includes("text/html")) {
        console.error("     SPA rewrite swallowed static asset — check vercel.json / deploy bundle");
      }
    }
  } catch (err) {
    failed++;
    console.error(`FAIL ${path} — ${err.message}`);
  }
}

if (failed > 0) {
  console.error(`\n${failed}/${PATHS.length} UI asset checks failed on ${host}`);
  process.exit(1);
}

console.log(`\nAll ${PATHS.length} UI assets OK on ${host}`);