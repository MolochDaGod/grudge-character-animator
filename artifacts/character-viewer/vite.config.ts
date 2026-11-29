import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";

// Production builds serve the heavy 3D asset tree from R2 (see src/config/assets.ts),
// so it must NOT ship in the deploy bundle. Two prune scopes:
//
//  - WHOLESALE: `anims` (66 MB baked clips + source FBX, R2-backed), `models-glb`
//    (R2-backed), and `textures`/`models`/`envmaps` (dead weight — no runtime refs).
//  - UNDER `assets/`: delete only the heavy per-race subtrees (loaded via Three
//    loaders → rewritten to R2 by installAssetPipeline). KEEP the lightweight UI
//    art (~3.5 MB) that the DOM/CSS reference with raw root-relative paths and which
//    therefore CANNOT be rewritten at runtime (CSS `border-image url()`, `<img src>`
//    for skill/class icons), plus the small JSON manifests fetched same-origin.
const PRUNED_PUBLIC_DIRS = ["anims", "models-glb", "textures", "models", "envmaps"];
const KEEP_UNDER_ASSETS = new Set([
  "ui",
  "skills",
  "tools",
  "emblems",
  "class-emblems",
  // Modular /world building kit (small GLBs — not on R2 until upload-r2 runs).
  "world",
]);

/**
 * Park R2-backed trees OUT of public/ before Vite copies public→outDir.
 * Without this, build stalls after "modules transformed" copying ~1GB
 * (anims/FBX race packs) that pruneHeavyAssets would delete anyway.
 * Never touches GrudgeBuilder client — local park under .vite-park-public only.
 */
function parkHeavyPublicDuringBuild(publicRoot: string): Plugin {
  const parkRoot = path.join(publicRoot, "..", ".vite-park-public");
  const parked: string[] = [];

  const park = (rel: string) => {
    const from = path.join(publicRoot, rel);
    if (!fs.existsSync(from)) return;
    const to = path.join(parkRoot, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (fs.existsSync(to)) fs.rmSync(to, { recursive: true, force: true });
    fs.renameSync(from, to);
    parked.push(rel);
    console.info(`[park-public] ${rel}`);
  };

  const restore = () => {
    for (const rel of parked.splice(0, parked.length)) {
      const from = path.join(parkRoot, rel);
      const to = path.join(publicRoot, rel);
      if (!fs.existsSync(from)) continue;
      fs.mkdirSync(path.dirname(to), { recursive: true });
      if (fs.existsSync(to)) fs.rmSync(to, { recursive: true, force: true });
      fs.renameSync(from, to);
      console.info(`[park-public] restored ${rel}`);
    }
  };

  return {
    name: "grudge-park-heavy-public",
    apply: "build",
    // Must stay parked through publicDir copy. Restoring in buildEnd was too early —
    // Vite then recopied ~1GB anims/FBX and stalled after "modules transformed".
    buildStart() {
      fs.mkdirSync(parkRoot, { recursive: true });
      for (const dir of PRUNED_PUBLIC_DIRS) park(dir);
      const assetsDir = path.join(publicRoot, "assets");
      if (fs.existsSync(assetsDir)) {
        for (const entry of fs.readdirSync(assetsDir)) {
          if (KEEP_UNDER_ASSETS.has(entry) || entry.endsWith(".json")) continue;
          park(path.join("assets", entry));
        }
      }
    },
    buildEnd(err) {
      if (err) restore();
    },
    closeBundle() {
      restore();
    },
  };
}

function pruneHeavyAssets(outDir: string): Plugin {
  return {
    name: "grudge-prune-r2-assets",
    apply: "build",
    closeBundle() {
      for (const dir of PRUNED_PUBLIC_DIRS) {
        fs.rmSync(path.join(outDir, dir), { recursive: true, force: true });
      }
      const assetsDir = path.join(outDir, "assets");
      if (!fs.existsSync(assetsDir)) return;
      for (const entry of fs.readdirSync(assetsDir)) {
        // Keep curated light UI dirs and any top-level JSON manifest.
        if (KEEP_UNDER_ASSETS.has(entry) || entry.endsWith(".json")) continue;
        fs.rmSync(path.join(outDir, "assets", entry), {
          recursive: true,
          force: true,
        });
      }
    },
  };
}

const rawPort = process.env.PORT ?? "24811";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? "/";

export default defineConfig(async ({ command }) => ({
  base: basePath,
  // Default asset origin, keyed off the Vite command (NOT NODE_ENV / import.meta.env.PROD,
  // which is unreliable here — the deploy build runs with NODE_ENV=development).
  //  - `serve` (dev): "" = same-origin, so the lab authors/previews local public assets.
  //  - `build` (deploy): the live R2 bucket, since the heavy asset tree is pruned from
  //    the bundle (see pruneHeavyAssets). VITE_ASSET_BASE still overrides at runtime.
  define: {
    __GRUDGE_ASSET_BASE_DEFAULT__: JSON.stringify(
      command === "build" ? "https://assets.grudge-studio.com" : "",
    ),
  },
  plugins: [
    react(),
    tailwindcss(),
    parkHeavyPublicDuringBuild(path.resolve(import.meta.dirname, "public")),
    pruneHeavyAssets(path.resolve(import.meta.dirname, "dist/public")),
    // Dev-only Replit plugins. Gate on `command === "serve"` (dev server) so they
    // NEVER load during `vite build`. Cartographer scans the whole monorepo root
    // (incl. this artifact's large public/ assets) and stalls the production build
    // when it loads — and the deploy build does not set NODE_ENV=production, so a
    // NODE_ENV check is not a reliable guard here.
    ...(command === "serve" &&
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
    },
    dedupe: ["react", "react-dom", "three"],
  },
  optimizeDeps: {
    esbuildOptions: {
      target: "esnext",
    },
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    // Emit the app's own JS/CSS/imported assets under `bundle/` (NOT the default
    // `assets/`), so pruneHeavyAssets can delete the copied public `assets/` tree
    // without nuking the application bundle.
    assetsDir: "bundle",
  },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: false,
      allow: [
        path.resolve(import.meta.dirname),
        path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
      ],
    },
    hmr: {
      overlay: false,
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
}));
