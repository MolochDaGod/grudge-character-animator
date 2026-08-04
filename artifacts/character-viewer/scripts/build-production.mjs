#!/usr/bin/env node
/**
 * Production build with deploy env baked in (no shell env vars required).
 * Used by deploy-production.ps1 and GitHub Actions (deploy-character-viewer.yml).
 *
 * Fleet SSOT (grudge-production-wiring):
 *   Auth UI     → id.grudge-studio.com
 *   Game data   → same-origin /api/* → CF Pages worker → Railway
 *   Play client → client.grudge-studio.com
 *   Assets      → assets.grudge-studio.com (vite define / R2)
 *
 * Never bake api.grudge-studio.com (deprecated split-brain).
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const env = {
  ...process.env,
  PORT: "24811",
  BASE_PATH: "/",
  // Canonical fleet targets (character.grudge-studio.com top-nav external buttons).
  // Do NOT use codex.* (dead DNS) or apex grudge-studio.com/arpg-game (no DNS).
  VITE_WARLORDS_URL: "https://client.grudge-studio.com",
  VITE_GAME_BASE: "https://client.grudge-studio.com",
  VITE_ARPG_BASE: "https://arpg.grudge-studio.com",
  // Grudge ID gateway (login / sso-check)
  VITE_AUTH_GATEWAY: "https://id.grudge-studio.com",
  // Empty = same-origin /api (Pages _worker.js proxies to Railway). Never api.grudge-studio.com.
  VITE_GRUDGE_API: "",
  VITE_API_BASE: "",
  // Strip any CI secret that reintroduces the deprecated host.
  ...(process.env.VITE_API_BASE &&
  /api\.grudge-studio\.com/i.test(process.env.VITE_API_BASE)
    ? { VITE_API_BASE: "" }
    : {}),
};

const r = spawnSync("pnpm", ["exec", "vite", "build", "--config", "vite.config.ts"], {
  cwd: root,
  env,
  stdio: "inherit",
  shell: true,
});

process.exit(r.status ?? 1);
