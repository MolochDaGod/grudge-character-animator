import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

const rawPort = process.env.PORT ?? "25172";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? "/arpg-game/";

export default defineConfig(async ({ command }) => ({
  base: basePath,
  // Default asset host for the Heavy model + animation clips, keyed off the
  // Vite `command` (NOT NODE_ENV/PROD — the deploy build runs with
  // NODE_ENV=development). `serve` (dev/preview) → "" (root-relative; served
  // same-origin by character-viewer behind the shared proxy, which holds the
  // staged grudges assets locally); `build` (standalone deploy) → the
  // grudge-assets R2 bucket. VITE_ASSET_BASE overrides at runtime (main.tsx).
  define: {
    // Standalone Vercel deploy: same-origin /assets/* proxied to R2 in vercel.json.
    // Dev/preview serve: root-relative via character-viewer proxy.
    __GRUDGE_ASSET_BASE_DEFAULT__: JSON.stringify(
      command === "serve" || process.env.VERCEL ? "" : "https://assets.grudge-studio.com",
    ),
  },
  plugins: [
    react(),
    tailwindcss(),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-runtime-error-modal").then((m) =>
            m.default(),
          ),
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    // `three` must dedupe too — @react-three/postprocessing + postprocessing
    // each declare a `three` peer, and without this pnpm can resolve a 2nd copy
    // ("Multiple instances of Three.js" → broken instanceof checks in the
    // EffectComposer/bloom pass).
    dedupe: ["react", "react-dom", "three"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
}));
