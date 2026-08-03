/** Safe post-save redirect back to a fleet app (Warlords play client — never Foundry). */

const RETURN_HOST_RE =
  /(^|\.)grudge-studio\.com$|(^|\.)grudgewarlords\.com$|\.vercel\.app$/i;

/** Never bounce Save & Play back into Character Studio / grudge6 lab hosts. */
const BLOCKED_RETURN_HOSTS =
  /(^|\.)character\.grudge-studio\.com$|(^|\.)grudge6\.grudge-studio\.com$/i;

/**
 * Paths that are create/foundry surfaces — never use as post-create landing.
 * (These loop the player back into character.grudge-studio.com/foundry.)
 */
const BLOCKED_RETURN_PATH_RE =
  /\/foundry|\/create-character|\/character-creator|\/selector|\/studio(\/|$)|\/gcs(\/|$)/i;

const RETURN_TO_SESSION_KEY = "gcs_return_to";

/**
 * Production play host — grudgewarlords.com is the product Warlords app.
 * client.grudge-studio.com is the same SPA (legacy alias).
 */
const PRODUCTION_PLAY_ORIGIN = "https://grudgewarlords.com";
const LEGACY_PLAY_ORIGIN = "https://client.grudge-studio.com";

/**
 * Default post-create landing: /airship bridge on Warlords SPA.
 * Warlords routes first voyage → tutorial island; after tutorial → home island.
 * Prefer returnTo from Warlords create-character (tutorial first) when present.
 */
const DEFAULT_PLAY_PATH = "/airship";

/** Optional sandbox path when callers need procedural test terrain. */
export const TEST_PLAY_PATH = "/test-play";

function isAllowedReturnHost(hostname: string): boolean {
  if (BLOCKED_RETURN_HOSTS.test(hostname)) return false;
  return RETURN_HOST_RE.test(hostname);
}

function isBlockedPlayPath(pathname: string): boolean {
  return BLOCKED_RETURN_PATH_RE.test(pathname || "");
}

function sanitizeReturnTo(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!isAllowedReturnHost(url.hostname)) return null;
    if (typeof window !== "undefined" && url.hostname === window.location.hostname) {
      // Never stay on character.* after create
      return null;
    }
    if (isBlockedPlayPath(url.pathname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function readReturnToFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const raw =
    new URLSearchParams(window.location.search).get("returnTo") ||
    new URLSearchParams(window.location.search).get("return_uri");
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

export function defaultWarlordsReturnTo(path = DEFAULT_PLAY_PATH): string {
  if (typeof window === "undefined") return `${PRODUCTION_PLAY_ORIGIN}${path}`;
  const host = window.location.hostname;
  // Already on a play host → same origin
  if (host.includes("grudgewarlords") || host === "client.grudge-studio.com") {
    return `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`;
  }
  // Foundry / any other host → product Warlords app
  return `${PRODUCTION_PLAY_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Ensure a playable Warlords return URL exists (never character.* / foundry).
 */
export function ensureTutorialReturnTo(): void {
  if (typeof window === "undefined") return;
  const current = playUrlForReturn();
  try {
    const u = new URL(current);
    if (BLOCKED_RETURN_HOSTS.test(u.hostname) || isBlockedPlayPath(u.pathname)) {
      sessionStorage.setItem(
        RETURN_TO_SESSION_KEY,
        defaultWarlordsReturnTo(DEFAULT_PLAY_PATH),
      );
      return;
    }
    const path = u.pathname.toLowerCase();
    const isPlaySurface =
      path.includes("tutorial") ||
      path.includes("play") ||
      path.includes("combat") ||
      path.includes("airship") ||
      path.includes("home-island") ||
      path.includes("homeisland") ||
      path.includes("island-3d") ||
      path.includes("ocean") ||
      path.includes("sailing") ||
      path.includes("world") ||
      path.includes("intro") ||
      path.includes("heroes");
    if (!isPlaySurface) {
      sessionStorage.setItem(
        RETURN_TO_SESSION_KEY,
        defaultWarlordsReturnTo(DEFAULT_PLAY_PATH),
      );
    }
  } catch {
    sessionStorage.setItem(
      RETURN_TO_SESSION_KEY,
      defaultWarlordsReturnTo(DEFAULT_PLAY_PATH),
    );
  }
}

export function playUrlForReturn(): string {
  const candidate =
    readReturnToFromUrl() ??
    readStoredReturnTo() ??
    defaultWarlordsReturnTo(DEFAULT_PLAY_PATH);
  // Final hard guard — never return a foundry URL
  try {
    const u = new URL(candidate);
    if (BLOCKED_RETURN_HOSTS.test(u.hostname) || isBlockedPlayPath(u.pathname)) {
      return defaultWarlordsReturnTo(DEFAULT_PLAY_PATH);
    }
  } catch {
    return defaultWarlordsReturnTo(DEFAULT_PLAY_PATH);
  }
  return candidate;
}

/** Remember a Warlords play URL for post-Foundry save handoff. */
export function setStoredReturnTo(absoluteUrl: string): void {
  if (typeof window === "undefined") return;
  const clean = sanitizeReturnTo(absoluteUrl);
  if (clean) {
    sessionStorage.setItem(RETURN_TO_SESSION_KEY, clean);
  } else {
    // Rejected (e.g. foundry) — force production combat/airship
    sessionStorage.setItem(
      RETURN_TO_SESSION_KEY,
      defaultWarlordsReturnTo(DEFAULT_PLAY_PATH),
    );
  }
}

/**
 * After Railway create — leave Character Studio for Warlords play.
 * Never assign to character.grudge-studio.com/foundry.
 */
export function redirectAfterCharacterSave(characterId: string): void {
  const returnTo = playUrlForReturn();
  let url: URL;
  try {
    url = new URL(returnTo);
  } catch {
    url = new URL(defaultWarlordsReturnTo(DEFAULT_PLAY_PATH));
  }

  // Absolute last-line defense against create loops
  if (
    BLOCKED_RETURN_HOSTS.test(url.hostname) ||
    isBlockedPlayPath(url.pathname) ||
    (typeof window !== "undefined" && url.hostname === window.location.hostname)
  ) {
    url = new URL(defaultWarlordsReturnTo(DEFAULT_PLAY_PATH));
  }

  url.searchParams.set("characterId", characterId);
  url.searchParams.set("from", "gcs");
  url.searchParams.set("era", "warlords");

  try {
    if (typeof window !== "undefined") {
      const grudgeId = localStorage.getItem("grudge_account_id") || "guest";
      localStorage.setItem("grudge_active_character", characterId);
      localStorage.setItem(`gruda_active_character_${grudgeId}`, characterId);
      // Clear any poisoned return so hub won't re-open foundry
      sessionStorage.removeItem(RETURN_TO_SESSION_KEY);
    }
  } catch {
    /* ignore */
  }

  window.location.assign(url.href);
}

export { PRODUCTION_PLAY_ORIGIN, LEGACY_PLAY_ORIGIN, DEFAULT_PLAY_PATH };
