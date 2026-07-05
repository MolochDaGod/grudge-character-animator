/** Same-origin in dev (shared proxy). Standalone prod defaults to Railway game-data API. */
declare const __GRUDGE_API_BASE_DEFAULT__: string;

export function getApiOrigin(): string {
  const base = import.meta.env.VITE_API_BASE ?? __GRUDGE_API_BASE_DEFAULT__ ?? "";
  return String(base).replace(/\/+$/, "");
}

/** Prefix `/api/...` paths with the configured API origin (empty = same-origin). */
export function apiUrl(path: string): string {
  const rel = path.startsWith("/") ? path : `/${path}`;
  return `${getApiOrigin()}${rel}`;
}