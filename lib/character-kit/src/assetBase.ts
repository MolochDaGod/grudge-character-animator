// Configurable asset base for the character kit.
//
// Every model / texture / baked-clip URL this kit builds is ROOT-RELATIVE
// (`/assets/...`, `/anims/baked/...`). Those files physically live under the
// `character-viewer` artifact (mounted at `/`) and are reachable from any other
// artifact ONLY through the shared dev proxy. If a consumer (e.g. the
// `grudge-game` 3D world) is ever deployed/served on its own — without the
// viewer behind the same origin — those root-relative paths 404 and the world
// silently renders empty.
//
// To make that dependency explicit and overridable, callers can point the kit at
// an absolute asset host (a Pages/R2 origin, a CDN, etc.). `resolveAssetUrl`
// then prefixes every root-relative path with that base. The default base is
// "" — i.e. root-relative, preserving the existing same-origin/proxy behavior.

import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as THREE from "three";

let assetBase = "";

// Path prefixes that are always resolved root-relative (same origin), even when
// `assetBase` points at a CDN. Used by standalone deploys (e.g. arpg-game on
// Vercel) to ship small, newly-added asset subtrees in the deploy bundle while
// the bulk of models/clips still load from R2.
let sameOriginPrefixes: string[] = [];

// Vite `import.meta.env.BASE_URL` (e.g. `/arpg-game/`). Applied only to
// same-origin (bundled) paths so subpath deploys resolve correctly.
let appBasePath = "";

// Set the absolute origin (or origin+path prefix) that serves `/assets/*` and
// `/anims/*`. Trailing slashes are trimmed so callers can pass either form.
// Pass "" (the default) to keep root-relative URLs.
export function setAssetBase(base: string | undefined | null): void {
  assetBase = (base ?? "").replace(/\/+$/, "");
}

/**
 * Paths starting with any of these prefixes resolve root-relative (bundled on
 * the app origin) instead of against `assetBase`. Prefixes must start with `/`.
 */
export function setSameOriginPrefixes(prefixes: readonly string[]): void {
  sameOriginPrefixes = prefixes.map((p) => (p.startsWith("/") ? p : `/${p}`));
}

/** Prefix bundled same-origin paths with the Vite app base (import.meta.env.BASE_URL). */
export function setAppBasePath(base: string | undefined | null): void {
  const raw = (base ?? "/").trim();
  if (!raw || raw === "/") {
    appBasePath = "";
    return;
  }
  const withSlash = raw.startsWith("/") ? raw : `/${raw}`;
  appBasePath = withSlash.replace(/\/+$/, "");
}

function withAppBase(rel: string): string {
  return appBasePath ? `${appBasePath}${rel}` : rel;
}

// The currently configured asset base ("" when root-relative).
export function getAssetBase(): string {
  return assetBase;
}

/** FBX/GLTF/texture loaders need crossOrigin when assetBase is a CDN host. */
export function createFbxLoader(manager?: THREE.LoadingManager): FBXLoader {
  const loader = new FBXLoader(manager);
  if (assetBase) loader.crossOrigin = "anonymous";
  return loader;
}

export function createGltfLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  if (assetBase) loader.crossOrigin = "anonymous";
  return loader;
}

export function createTextureLoader(): THREE.TextureLoader {
  const loader = new THREE.TextureLoader();
  if (assetBase) loader.crossOrigin = "anonymous";
  return loader;
}

// Resolve a root-relative asset path against the configured base. Absolute URLs
// (http(s)://, protocol-relative //, or data:) are returned untouched.
export function resolveAssetUrl(path: string): string {
  if (/^([a-z]+:)?\/\//i.test(path) || path.startsWith("data:")) return path;
  const rel = path.startsWith("/") ? path : `/${path}`;
  if (sameOriginPrefixes.some((p) => rel.startsWith(p))) return withAppBase(rel);
  return `${assetBase}${rel}`;
}

// Build a loud, actionable Error for a failed asset fetch/load. The most common
// cause is that the resolved URL points at a host that does not actually serve
// these files (e.g. the world deployed standalone, or `character-viewer` not
// running in dev). The message names the URL and the configured base so the
// failure is obvious instead of a silent empty scene.
export function assetLoadError(url: string, cause?: unknown): Error {
  const base = assetBase || "(root-relative — same origin)";
  const bundled =
    sameOriginPrefixes.length > 0
      ? ` Bundled paths (${sameOriginPrefixes.join(", ")}) resolve same-origin via setSameOriginPrefixes().`
      : "";
  const hint =
    "These files (/assets/*, /anims/*) come from the configured asset host (assetBase). " +
    "grudge-game defaults to the grudge-assets R2 bucket (assets.grudge-studio.com); " +
    'with assetBase="" they are root-relative and require character-viewer behind the same origin. ' +
    "Override via setAssetBase() / VITE_ASSET_BASE." +
    bundled;
  const err = new Error(`[character-kit] failed to load asset: ${url} (assetBase=${base}). ${hint}`);
  if (cause !== undefined) (err as { cause?: unknown }).cause = cause;
  return err;
}

// Probe whether the configured asset host is reachable. Fetches a tiny known
// file (the asset manifest) and resolves to true only on an OK response.
// Never throws — returns false on any network/HTTP error so callers can render
// a clear warning instead of crashing.
export async function probeAssetHost(
  signal?: AbortSignal,
): Promise<{ ok: boolean; url: string; status?: number; error?: string }> {
  const url = resolveAssetUrl("/assets/manifest.json");
  try {
    const res = await fetch(url, { method: "GET", cache: "no-store", signal });
    return { ok: res.ok, url, status: res.status };
  } catch (err) {
    return { ok: false, url, error: err instanceof Error ? err.message : String(err) };
  }
}
