import * as THREE from "three";

/**
 * Single source of truth for where heavy 3D assets are served from.
 *
 * - **Dev** (`vite serve`): default "" = same-origin. Vite serves `/assets/*` and
 *   `/anims/*` straight from `public/`, so the lab edits/previews local assets
 *   with no network round-trip.
 * - **Production build** (`vite build`): defaults to the live GRUDGE R2 bucket
 *   (`assets.grudge-studio.com`, same one grudge-game uses). The deploy bundle
 *   ships WITHOUT the ~450 MB asset tree (pruned in vite.config.ts), so every
 *   `/assets|/anims` request is served from R2 instead.
 *
 * Override either default with `VITE_ASSET_BASE` (set it to "" to force
 * same-origin even in a build). A single LoadingManager URL rewrite below points
 * every loader at the configured origin — no changes to the scattered path literals.
 */
// Injected at config-load time by vite.config.ts `define`, keyed off the Vite
// command: "" for `serve` (dev, same-origin local assets), the R2 bucket for
// `build` (deploy, heavy tree pruned). Keyed off `command`, not NODE_ENV /
// import.meta.env.PROD, which is unreliable here (deploy build = NODE_ENV=development).
declare const __GRUDGE_ASSET_BASE_DEFAULT__: string;
const DEFAULT_ASSET_BASE: string =
  typeof __GRUDGE_ASSET_BASE_DEFAULT__ === "string"
    ? __GRUDGE_ASSET_BASE_DEFAULT__
    : "";
const RAW_BASE = (import.meta.env.VITE_ASSET_BASE ?? DEFAULT_ASSET_BASE).trim();
export const ASSET_BASE: string = RAW_BASE.replace(/\/+$/, "");

/** Roots we own and are safe to rewrite to the CDN origin. */
function isOwnedAssetPath(url: string): boolean {
  return url.startsWith("/assets/") || url.startsWith("/anims/");
}

/** Resolve a root-relative asset path against the configured asset base. */
export function assetUrl(path: string): string {
  if (ASSET_BASE && isOwnedAssetPath(path)) return ASSET_BASE + path;
  return path;
}

/**
 * Lightweight UI art that ships in the deploy bundle (see vite.config KEEP_UNDER_ASSETS).
 * DOM `<img>` and CSS `url()` cannot use the Three.js LoadingManager rewrite, so these
 * paths must be resolved explicitly and stay same-origin (never the R2 CDN).
 */
const UI_ASSET_ROOTS = [
  "assets/emblems/",
  "assets/class-emblems/",
  "assets/ui/",
  "assets/skills/",
  "assets/tools/",
] as const;

function normalizeUiPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return trimmed;
  return trimmed.startsWith("/") ? trimmed.slice(1) : trimmed;
}

function isUiAssetPath(path: string): boolean {
  const p = normalizeUiPath(path);
  return UI_ASSET_ROOTS.some((root) => p.startsWith(root));
}

/** Resolve DOM/CSS lightweight UI paths — honours Vite BASE_URL, stays same-origin. */
export function uiAssetUrl(path: string): string {
  const rel = normalizeUiPath(path);
  if (!rel) return rel;
  if (!isUiAssetPath(rel)) return path.startsWith("/") ? path : `/${rel}`;
  const base = import.meta.env.BASE_URL;
  return `${base}${rel}`.replace(/\/{2,}/g, "/");
}

let installed = false;

/**
 * Install global asset behaviour. Call once, before anything loads:
 *  - enable THREE.Cache so re-loads (race switches, weapon swaps, ragdoll rebuilds)
 *    reuse the already-fetched file instead of re-downloading it.
 *  - if an asset base is configured, rewrite every owned `/assets|/anims` URL to it
 *    via the DefaultLoadingManager (all loaders here use the default manager).
 */
export function installAssetPipeline(): void {
  if (installed) return;
  installed = true;

  THREE.Cache.enabled = true;

  if (ASSET_BASE) {
    THREE.DefaultLoadingManager.setURLModifier((url) =>
      isOwnedAssetPath(url) ? ASSET_BASE + url : url,
    );
  }
}

/**
 * Best-effort warm of the default race's model + texture so the first viewer
 * load is instant. Failures are intentionally swallowed — this is a cache prime,
 * not a correctness path. Loaders are imported lazily to keep them out of the
 * initial critical render.
 */
export async function preloadDefaultRace(): Promise<void> {
  try {
    const [{ RACES }, { FBXLoader }, { TGALoader }] = await Promise.all([
      import("../types/races"),
      import("three/examples/jsm/loaders/FBXLoader.js"),
      import("three/examples/jsm/loaders/TGALoader.js"),
    ]);
    const race = RACES[0];
    if (!race) return;
    const noop = () => {};
    new FBXLoader().load(race.modelUrl, noop, undefined, noop);
    if (race.textureUrl) new TGALoader().load(race.textureUrl, noop, undefined, noop);
  } catch {
    /* preload is best-effort */
  }
}
