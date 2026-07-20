#!/usr/bin/env node
/**
 * Production build with deploy env baked in (no shell env vars required).
 * Used by deploy-production.ps1 and local CI.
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
  VITE_API_BASE: "https://api.grudge-studio.com",
};

const r = spawnSync("pnpm", ["exec", "vite", "build", "--config", "vite.config.ts"], {
  cwd: root,
  env,
  stdio: "inherit",
  shell: true,
});

process.exit(r.status ?? 1);
