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
  // grudge-game ships on Cloudflare Pages (codex.*); grudge-studio.com/game is legacy Vercel.
  VITE_GAME_BASE: "https://codex.grudge-studio.com/game",
  VITE_ARPG_BASE: "https://grudge-studio.com/arpg-game",
  VITE_API_BASE: "https://api.grudge-studio.com",
};

const r = spawnSync("pnpm", ["exec", "vite", "build", "--config", "vite.config.ts"], {
  cwd: root,
  env,
  stdio: "inherit",
  shell: true,
});

process.exit(r.status ?? 1);