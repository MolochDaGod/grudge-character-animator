import * as THREE from "three";

/**
 * Single source of truth for where heavy 3D assets are served from.
 *
 * Default ("") = same-origin: Vite serves `/assets/*` and `/anims/*` from `public/`.
 * Set `VITE_ASSET_BASE` (e.g. a Cloudflare Pages/R2 origin like
 * "https://assets.grudge.example") to offload the ~270 MB of models/textures/anims
 * to a CDN with NO changes to the scattered asset-path literals — a single
 * LoadingManager URL rewrite below points every loader at the new origin.
 */
const RAW_BASE = (import.meta.env.VITE_ASSET_BASE ?? "").trim();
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
