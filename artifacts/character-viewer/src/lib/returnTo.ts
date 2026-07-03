/** Safe post-save redirect back to a fleet app (Warlords, RTS, etc.). */

const RETURN_HOST_RE =
  /(^|\.)grudge-studio\.com$|(^|\.)grudgewarlords\.com$|\.vercel\.app$/i;

export function readReturnToFromUrl(): string | null {
  if (typeof window === "undefined") return null;
  const raw = new URLSearchParams(window.location.search).get("returnTo");
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (!RETURN_HOST_RE.test(url.hostname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function defaultWarlordsReturnTo(path = "/home"): string {
  if (typeof window === "undefined") return `https://grudgewarlords.com${path}`;
  return `${window.location.origin.includes("grudgewarlords") ? window.location.origin : "https://grudgewarlords.com"}${path}`;
}

export function playUrlForReturn(): string {
  return readReturnToFromUrl() ?? defaultWarlordsReturnTo("/home");
}

export function redirectAfterCharacterSave(characterId: string): boolean {
  const returnTo = readReturnToFromUrl();
  if (!returnTo) return false;
  const url = new URL(returnTo);
  url.searchParams.set("characterId", characterId);
  url.searchParams.set("from", "gcs");
  window.location.assign(url.href);
  return true;
}