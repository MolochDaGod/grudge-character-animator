#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const env = {
  ...process.env,
  PORT: process.env.PORT ?? "3000",
  BASE_PATH: process.env.BASE_PATH ?? "/game/",
};

const r = spawnSync("pnpm", ["exec", "vite", "build", "--config", "vite.config.ts"], {
  cwd: root,
  env,
  stdio: "inherit",
  shell: true,
});

process.exit(r.status ?? 1);