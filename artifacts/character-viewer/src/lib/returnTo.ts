/** Safe post-save redirect back to a fleet app (Warlords, RTS, etc.). */

const RETURN_HOST_RE =
  /(^|\.)grudge-studio\.com$|(^|\.)grudgewarlords\.com$|\.vercel\.app$/i;

/** Never bounce Save & Play back into Character Studio / grudge6 lab hosts. */
const BLOCKED_RETURN_HOSTS =
  /(^|\.)character\.grudge-studio\.com$|(^|\.)grudge6\.grudge-studio\.com$/i;

const RETURN_TO_SESSION_KEY = "gcs_return_to";

const TEST_PLAY_PATH = "/test-play";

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

export function defaultWarlordsReturnTo(path = TEST_PLAY_PATH): string {
  if (typeof window === "undefined") return `https://grudgewarlords.com${path}`;
  return `${window.location.origin.includes("grudgewarlords") ? window.location.origin : "https://grudgewarlords.com"}${path}`;
}

export function playUrlForReturn(): string {
  return (
    readReturnToFromUrl() ??
    readStoredReturnTo() ??
    defaultWarlordsReturnTo(TEST_PLAY_PATH)
  );
}

export function redirectAfterCharacterSave(characterId: string): void {
  const returnTo = playUrlForReturn();
  const url = new URL(returnTo);
  url.searchParams.set("characterId", characterId);
  url.searchParams.set("from", "gcs");
  window.location.assign(url.href);
}