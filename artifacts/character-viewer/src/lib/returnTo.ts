/** Safe post-save redirect back to a fleet app (Warlords, RTS, etc.). */

const RETURN_HOST_RE =
  /(^|\.)grudge-studio\.com$|(^|\.)grudgewarlords\.com$|\.vercel\.app$/i;

/** Never bounce Save & Play back into Character Studio / grudge6 lab hosts. */
const BLOCKED_RETURN_HOSTS =
  /(^|\.)character\.grudge-studio\.com$|(^|\.)grudge6\.grudge-studio\.com$/i;

const RETURN_TO_SESSION_KEY = "gcs_return_to";

/**
 * New heroes land on client /airship (Warlords era scene) — not /viewer lab.
 * Then home island is immediate (no level-20 gate). Tutorial is optional.
 *
 * Production crash (character.grudge-studio.com `index-A4qgsPj2.js`):
 * `playUrlForReturn` called `defaultWarlordsReturnTo(DEFAULT_PLAY_PATH)` but only
 * `DEFAULT_PLAY_PATH` was defined → Uncaught ReferenceError.
 */
/**
 * Default post-create landing: client airship (happy path 2026-07).
 * Override via Foundry dest chips (home-island / lobby / zone / world).
 * Ops: info.grudge-studio.com/WORLD_MAP.html
 */
const DEFAULT_PLAY_PATH = "/airship";

/** Optional sandbox path when callers need procedural test terrain. */
export const TEST_PLAY_PATH = "/test-play";

function isAllowedReturnHost(hostname: string): boolean {
  if (BLOCKED_RETURN_HOSTS.test(hostname)) return false;
  return RETURN_HOST_RE.test(hostname);
}

function sanitizeReturnTo(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!isAllowedReturnHost(url.hostname)) return null;
    if (typeof window !== "undefined" && url.hostname === window.location.hostname) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

export function readReturnToFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("returnTo");
  return sanitizeReturnTo(raw);
}

/** Stash returnTo before wouter navigations strip the query string. */
export function persistReturnToFromUrl(): void {
  if (typeof window === "undefined") return;
  const fromUrl = readReturnToFromUrl();
  if (fromUrl) {
    sessionStorage.setItem(RETURN_TO_SESSION_KEY, fromUrl);
    return;
  }
  const stored = sessionStorage.getItem(RETURN_TO_SESSION_KEY);
  if (stored && !sanitizeReturnTo(stored)) {
    sessionStorage.removeItem(RETURN_TO_SESSION_KEY);
  }
}

function readStoredReturnTo(): string | null {
  if (typeof window === "undefined") return null;
  return sanitizeReturnTo(sessionStorage.getItem(RETURN_TO_SESSION_KEY));
}

const PRODUCTION_PLAY_ORIGIN = "https://client.grudge-studio.com";

export function defaultWarlordsReturnTo(path = DEFAULT_PLAY_PATH): string {
  if (typeof window === "undefined") return `${PRODUCTION_PLAY_ORIGIN}${path}`;
  // Always return to Warlords game client, never stay on character.* hosts
  const host = window.location.hostname;
  if (host.includes("grudgewarlords") || host.includes("client.grudge-studio")) {
    return `${window.location.origin}${path}`;
  }
  return `${PRODUCTION_PLAY_ORIGIN}${path}`;
}

/**
 * Ensure a playable Warlords return URL exists (never character.* / viewer).
 * Prefer explicit session dest; otherwise default to shipwreck tutorial.
 */
export function ensureTutorialReturnTo(): void {
  if (typeof window === "undefined") return;
  const current = playUrlForReturn();
  try {
    const u = new URL(current);
    const path = u.pathname.toLowerCase();
    const isPlaySurface =
      path.includes("tutorial") ||
      path.includes("play") ||
      path.includes("home-island") ||
      path.includes("island-3d") ||
      path.includes("ocean") ||
      path.includes("sailing") ||
      path.includes("world");
    if (!isPlaySurface) {
      sessionStorage.setItem(RETURN_TO_SESSION_KEY, defaultWarlordsReturnTo(DEFAULT_PLAY_PATH));
    }
  } catch {
    sessionStorage.setItem(RETURN_TO_SESSION_KEY, defaultWarlordsReturnTo(DEFAULT_PLAY_PATH));
  }
}

export function playUrlForReturn(): string {
  return (
    readReturnToFromUrl() ??
    readStoredReturnTo() ??
    defaultWarlordsReturnTo(DEFAULT_PLAY_PATH)
  );
}

/** Remember a Warlords play URL for post-Foundry save handoff. */
export function setStoredReturnTo(absoluteUrl: string): void {
  if (typeof window === "undefined") return;
  const clean = sanitizeReturnTo(absoluteUrl);
  if (clean) sessionStorage.setItem(RETURN_TO_SESSION_KEY, clean);
}

export function redirectAfterCharacterSave(characterId: string): void {
  const returnTo = playUrlForReturn();
  const url = new URL(returnTo);
  url.searchParams.set("characterId", characterId);
  url.searchParams.set("from", "gcs");
  // Prefer home-island / play over accidental character.* loops
  try {
    if (typeof window !== "undefined") {
      const grudgeId = localStorage.getItem("grudge_account_id") || "guest";
      localStorage.setItem("grudge_active_character", characterId);
      localStorage.setItem(`gruda_active_character_${grudgeId}`, characterId);
    }
  } catch {
    /* ignore */
  }
  window.location.assign(url.href);
}
