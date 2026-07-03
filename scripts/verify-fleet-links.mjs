#!/usr/bin/env node
/**
 * HEAD-check canonical Grudge Studio fleet URLs (domains, APIs, CDNs).
 * Exit 1 when any required endpoint is down. Warn-only for optional infra.
 *
 *   node scripts/verify-fleet-links.mjs
 */
const REQUIRED = [
  { url: "https://coder.grudge-studio.com/", label: "coder SPA" },
  { url: "https://assets.grudge-studio.com/manifest.json", label: "assets CDN manifest" },
  { url: "https://objectstore.grudge-studio.com/master-items.json", label: "objectstore items" },
  { url: "https://id.grudge-studio.com/", label: "Grudge ID" },
  { url: "https://info.grudge-studio.com/GRUDGE_Item_Database.html", label: "item DB" },
  { url: "https://arpg-game-blond.vercel.app/", label: "ARPG deploy" },
];

const OPTIONAL = [
  { url: "https://heroes.grudge-studio.com/", label: "hero codex" },
  { url: "https://api.vibe.grudge-studio.com/api/health", label: "vibe API gateway" },
  { url: "https://coder.grudge-studio.com/api/health", label: "coder /api health" },
  { url: "https://warlord-genesis.vercel.app/", label: "warlord-genesis" },
  { url: "https://grudachain.grudge-studio.com/", label: "grudachain alias" },
];

const failures = [];
const warnings = [];

async function probe({ url, label }, strict) {
  try {
    let res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 405 || res.status === 404) {
      res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(15000),
      });
    }
    if (res.ok || (res.status >= 300 && res.status < 400)) {
      console.log(`ok  ${label} (${res.status})`);
      return;
    }
    const msg = `${label} → HTTP ${res.status} (${url})`;
    if (strict) failures.push(msg);
    else warnings.push(msg);
    console.warn(`warn ${msg}`);
  } catch (e) {
    const msg = `${label} → ${e instanceof Error ? e.message : "error"} (${url})`;
    if (strict) failures.push(msg);
    else warnings.push(msg);
    console.warn(`warn ${msg}`);
  }
}

for (const entry of REQUIRED) await probe(entry, true);
for (const entry of OPTIONAL) await probe(entry, false);

if (warnings.length) {
  console.log(`\n${warnings.length} optional endpoint(s) need infra attention.`);
}

if (failures.length) {
  console.error("\nFleet link verify FAILED:");
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}

console.log("\nFleet link verify passed");