/**
 * Canonical Grudge Studio fleet URLs — aligned with GrudgeBuilder @shared/fleet/manifest.ts.
 * Never use molochdagod.github.io/ObjectStore in app code (deprecated mirror).
 */

/** Hosts that must not appear in production fetch URLs. */
export const DEPRECATED_FLEET_HOSTS = [
  "molochdagod.github.io",
  "grudge-objectstore.pages.dev",
] as const;

function stripTrailingSlash(url: string): string {
  return url.replace(/\/$/, "");
}

function envOrigin(key: string, fallback: string): string {
  const raw =
    typeof import.meta !== "undefined" &&
    import.meta.env &&
    typeof (import.meta.env as Record<string, string | undefined>)[key] === "string"
      ? (import.meta.env as Record<string, string>)[key]
      : undefined;
  return stripTrailingSlash(raw || fallback);
}

/** ObjectStore worker origin (JSON + static icon mirror). */
export const OBJECTSTORE_ORIGIN = envOrigin(
  "VITE_OBJECTSTORE_ORIGIN",
  "https://objectstore.grudge-studio.com",
);

/** JSON catalog API root — master-items.json, weapons.json, etc. */
export const OBJECTSTORE_API_V1 = `${OBJECTSTORE_ORIGIN}/api/v1`;

/** Binary CDN — models, textures, baked anims when not same-origin. */
export const ASSETS_CDN = envOrigin(
  "VITE_ASSETS_URL",
  "https://assets.grudge-studio.com",
);

/** Railway game-data API (characters, islands). Override for standalone api-server dev. */
export const GAME_DATA_API = envOrigin(
  "VITE_GAME_DATA_API",
  "https://grudge-api-production-0d46.up.railway.app",
);

/** Playable 3D world lobby (/game/world on grudge-game). */
export const GAME_LOBBY_URL = envOrigin(
  "VITE_GAME_LOBBY_URL",
  "https://grudge6.grudge-studio.com/game/world",
);

/**
 * Base for catalog fetches using paths like `/api/v1/weapons.json`.
 * Kept as origin (not /api/v1) so existing path strings stay valid.
 */
export const GRUDGE_API_BASE = OBJECTSTORE_ORIGIN;

/** Icon/static paths relative to ObjectStore origin (icons/, sprites/, …). */
export const GEAR_CDN = OBJECTSTORE_ORIGIN;

export function objectStoreUrl(path: string): string {
  return `${OBJECTSTORE_ORIGIN}/${path.replace(/^\//, "")}`;
}

/** @deprecated Use objectStoreUrl — kept for grudge-api client compatibility. */
export function grudgeAssetUrl(path: string | null | undefined): string {
  if (!path) return "";
  return objectStoreUrl(path);
}

export function assertCanonicalUrl(url: string, label = "URL"): void {
  for (const host of DEPRECATED_FLEET_HOSTS) {
    if (url.includes(host)) {
      throw new Error(`${label} uses deprecated host ${host}: ${url}`);
    }
  }
}