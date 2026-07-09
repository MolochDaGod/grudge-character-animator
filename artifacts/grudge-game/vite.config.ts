import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

const rawPort = process.env.PORT ?? "3000";

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH ?? "/game/";

export default defineConfig(async ({ command }) => ({
  base: basePath,
  // Default asset host for /world models + baked clips, keyed off the Vite
  // `command` (NOT NODE_ENV/PROD — the deploy build runs with
  // NODE_ENV=development, so those are unreliable here, same as the dev-plugin
  // guard above). `serve` (dev/preview) → "" (root-relative, served same-origin
  // by character-viewer behind the shared proxy, which has ALL baked clips
  // locally); `build` (standalone deploy) → the grudge-assets R2 bucket.
  // VITE_ASSET_BASE still overrides at runtime (see main.tsx).
  define: {
    __GRUDGE_ASSET_BASE_DEFAULT__: JSON.stringify(
      command === "serve" ? "" : "https://assets.grudge-studio.com",
    ),
    __GRUDGE_API_BASE_DEFAULT__: JSON.stringify(
      command === "serve" ? "" : "https://grudge-api-production-0d46.up.railway.app",
    ),
  },
  plugins: [
    react(),
    tailwindcss(),
    // Dev-only Replit plugins. Gate on `command === "serve"` (dev server) so they
    // NEVER load during `vite build`. Cartographer scans the whole monorepo root
    // and the deploy build does not set NODE_ENV=production, so a NODE_ENV check is
    // not a reliable guard here.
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
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
    // The three-vendor and rapier-vendor chunks are inherently large (Three.js +
    // Rapier's embedded WASM) but are lazy-loaded only on the /world route, so
    // they never block first paint. Raise the warning limit above them so the
    // warning still fires if the *initial* bundle ever balloons past ~2.5 MB.
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          // Three.js / R3F / Rapier are only reached through the lazily-loaded
          // /world route, so they stay out of the initial bundle. Rapier's WASM
          // glue is bulky and independent of Three, so give it its own chunk for
          // better caching / parallel fetch.
          if (id.includes("@dimforge/")) {
            return "rapier-vendor";
          }
          if (
            id.includes("/three/") ||
            id.includes("three-stdlib") ||
            id.includes("@react-three/") ||
            id.includes("/meshline/")
          ) {
            return "three-vendor";
          }
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/scheduler/") ||
            id.includes("/wouter/") ||
            id.includes("@tanstack/")
          ) {
            return "react-vendor";
          }
          return undefined;
        },
      },
    },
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
