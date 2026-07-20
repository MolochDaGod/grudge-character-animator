/** Sibling production SPAs — Warlords client is the play target, not /viewer. */

const DEFAULT_GAME_BASE = "http://localhost:22711/game";
const DEFAULT_ARPG_BASE = "http://localhost:5174/arpg-game";

/** Canonical Warlords production SPA (tutorial / open world / trailer). */
const WARLORDS_ORIGIN = "https://client.grudge-studio.com";
/** ARPG combat lab (danger room lives here; press V in-lab). */
const ARPG_ORIGIN = "https://arpg.grudge-studio.com";

/** Hosts that were baked into old deploys and must never be used. */
const BROKEN_HOST_RE =
  /(^|\.)codex\.grudge-studio\.com$|(^)grudge-studio\.com$|(^|\.)warlord-genesis\.vercel\.app$/i;

function isUsableOrigin(raw: string | undefined | null): raw is string {
  if (raw == null || raw === "") return false;
  try {
    const u = new URL(raw.includes("://") ? raw : `https://${raw}`);
    if (BROKEN_HOST_RE.test(u.hostname)) return false;
    // Relative paths or localhost-only strings are fine for dev.
    return true;
  } catch {
    return false;
  }
}

function stripSlash(s: string): string {
  return s.replace(/\/$/, "");
}

/**
 * Where “Play / Tutorial” leaves Character Studio.
 * Never bounce into character.grudge-studio.com/viewer.
 */
export function warlordsPlayBase(): string {
  const env = import.meta.env.VITE_WARLORDS_URL as string | undefined;
  if (isUsableOrigin(env)) return stripSlash(env);

  if (typeof window !== "undefined") {
    const { protocol, hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:5000`;
    }
    // Studio hosts → production Warlords client
    if (
      hostname === "character.grudge-studio.com" ||
      hostname.endsWith(".grudge-studio.com") ||
      hostname.includes("vercel.app")
    ) {
      return WARLORDS_ORIGIN;
    }
  }
  return WARLORDS_ORIGIN;
}

function siblingBase(envKey: string, localPort: number, path: string, productionFallback: string): string {
  const env = import.meta.env[envKey] as string | undefined;
  if (isUsableOrigin(env)) return stripSlash(env);

  if (typeof window !== "undefined") {
    const { protocol, hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:${localPort}${path}`;
    }
    return productionFallback;
  }
  return envKey === "VITE_GAME_BASE" ? DEFAULT_GAME_BASE : DEFAULT_ARPG_BASE;
}

export function gameBase(): string {
  // Production play = Warlords SPA root (not /game under portal, not /viewer)
  if (typeof window !== "undefined") {
    const h = window.location.hostname;
    if (h === "character.grudge-studio.com" || h.endsWith(".grudge-studio.com")) {
      return warlordsPlayBase();
    }
  }
  return siblingBase("VITE_GAME_BASE", 22711, "/game", WARLORDS_ORIGIN);
}

export function arpgBase(): string {
  return siblingBase("VITE_ARPG_BASE", 5174, "/arpg-game", ARPG_ORIGIN);
}

export function gameWorldUrl(): string {
  return `${gameBase()}/world`;
}

export function gameTutorialUrl(): string {
  return `${gameBase()}/tutorial`;
}

/**
 * Live cinematic flyby via /island-3d (not /play).
 * /play still forces create-character when no hero — that is the foundry loop.
 */
export function liveFlybyUrl(sector = "haven_shore"): string {
  const base = warlordsPlayBase();
  const q = new URLSearchParams({
    mode: "zone",
    sector,
    worldSeed: "grudge-world-1",
    flyby: "1",
    proof: "1",
    trailer: "1",
  });
  return `${base}/island-3d?${q.toString()}`;
}

export function arpgLabUrl(): string {
  return arpgBase();
}

/** Danger Room lives inside the arpg combat lab (hold V in-game). */
export function arpgDangerRoomUrl(): string {
  const base = arpgBase();
  // Deep-link hint for future panel open; lab still boots at root.
  return `${base}/?panel=danger`;
}
