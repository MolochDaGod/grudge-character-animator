import * as THREE from "three";
import { RACES } from "../types/races";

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
const RAW_BASE = (import.meta.env?.VITE_ASSET_BASE ?? DEFAULT_ASSET_BASE).trim();
export const ASSET_BASE: string = RAW_BASE.replace(/\/+$/, "");

/**
 * Roots we own and are safe to rewrite to the CDN origin.
 *
 * NEVER rewrite these (shipped in Pages zip / same-origin only):
 *   - `/assets/world/**` — pirate lords, airship crew scene, floor kit
 *   - `/models/warlords/foundry/**` — legacy path; prefer `/assets/world/airship/**`
 *
 * CDN 404s for foundry GLBs killed the airship + skybox in production.
 */
function isOwnedAssetPath(url: string): boolean {
  if (url.startsWith("/assets/world/")) return false;
  if (url.startsWith("/models/warlords/foundry/")) return false;
  return (
    url.startsWith("/assets/") ||
    url.startsWith("/anims/") ||
    url.startsWith("/models/warlords/")
  );
}

/** Pull `/assets/...` or `/anims/...` out of absolute, relative, or Windows-style loader URLs. */
function ownedAssetPath(url: string): string | null {
  const normalized = url.replace(/\\/g, "/");
  if (isOwnedAssetPath(normalized)) return normalized.split("?")[0]!;
  if (normalized.startsWith("http://") || normalized.startsWith("https://")) {
    try {
      const pathname = new URL(normalized).pathname;
      if (isOwnedAssetPath(pathname)) return pathname;
    } catch {
      return null;
    }
  }
  const assetsIdx = normalized.indexOf("/assets/");
  if (assetsIdx >= 0) return normalized.slice(assetsIdx).split("?")[0]!;
  const animsIdx = normalized.indexOf("/anims/");
  if (animsIdx >= 0) return normalized.slice(animsIdx).split("?")[0]!;
  return null;
}

/**
 * Unity FBX exports embed `.psd` texture paths browsers cannot decode. Remap to the
 * shipped WebP body atlas for that race (Scene.tsx applies skin/clothing tints on top).
 */
function remapEmbeddedPsd(url: string): string | null {
  if (!/\.psd/i.test(url)) return null;
  const owned = ownedAssetPath(url);
  if (!owned) return null;
  for (const race of RACES) {
    if (owned.includes(`/assets/${race.id}/`)) return race.textureUrl;
  }
  return null;
}

function resolveLoaderUrl(url: string): string {
  const psdRemap = remapEmbeddedPsd(url);
  if (psdRemap) return ASSET_BASE ? ASSET_BASE + psdRemap : psdRemap;
  if (ASSET_BASE && isOwnedAssetPath(url)) return ASSET_BASE + url;
  if (ASSET_BASE) {
    const owned = ownedAssetPath(url);
    if (owned && isOwnedAssetPath(owned)) return ASSET_BASE + owned;
  }
  return url;
}

/** Resolve a root-relative asset path against the configured asset base. */
export function assetUrl(path: string): string {
  if (ASSET_BASE && isOwnedAssetPath(path)) return ASSET_BASE + path;
  return path;
}

/** Any fleet CDN path (/assets, /icons, /sprites, /backgrounds, …). Dev = same-origin. */
export function cdnUrl(path: string): string {
  const normalized = normalizeAssetPath(path);
  if (ASSET_BASE) return ASSET_BASE + normalized;
  return normalized;
}

/** Canonical R2 CDN — fleet SSOT for all binary assets (GrudgeBuilder artAssets pattern). */
export const ASSET_CDN = "https://assets.grudge-studio.com";

function normalizeAssetPath(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return trimmed;
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

/**
 * Resolve DOM/CSS image paths (emblems, skill icons, UI frames, harvest sprites).
 * Uses the same CDN as Three.js loaders — dev stays same-origin when ASSET_BASE is "".
 */
export function uiAssetUrl(path: string): string {
  return assetUrl(normalizeAssetPath(path));
}

let installed = false;

/**
 * Install global asset behaviour. Call once, before anything loads:
 *  - enable THREE.Cache so re-loads (race switches, weapon swaps, ragdoll rebuilds)
 *    reuse the already-fetched file instead of re-downloading it.
 *  - rewrite FBX-embedded `.psd` stubs to the race WebP atlas (avoids CDN 404s)
 *  - if an asset base is configured, rewrite every owned `/assets|/anims` URL to it
 *    via the DefaultLoadingManager (all loaders here use the default manager).
 */
export function installAssetPipeline(): void {
  if (installed) return;
  installed = true;

  THREE.Cache.enabled = true;
  THREE.DefaultLoadingManager.setURLModifier(resolveLoaderUrl);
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
