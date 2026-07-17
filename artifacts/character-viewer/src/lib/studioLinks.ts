/** Sibling production SPAs — Warlords client is the play target, not /viewer. */

const DEFAULT_GAME_BASE = "http://localhost:22711/game";
const DEFAULT_ARPG_BASE = "http://localhost:5174/arpg-game";
/** Canonical Warlords production SPA (tutorial / open world). */
const WARLORDS_ORIGIN = "https://grudgewarlords.com";

/**
 * Where “Play / Tutorial” leaves Character Studio.
 * Never bounce into character.grudge-studio.com/viewer.
 */
export function warlordsPlayBase(): string {
  const env = import.meta.env.VITE_WARLORDS_URL as string | undefined;
  if (env != null && env !== "") return env.replace(/\/$/, "");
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

function siblingBase(envKey: string, localPort: number, path: string): string {
  const env = import.meta.env[envKey] as string | undefined;
  if (env != null && env !== "") return env.replace(/\/$/, "");
  if (typeof window !== "undefined") {
    const { protocol, hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:${localPort}${path}`;
    }
    // grudge-game sibling only for explicit lab; play uses warlordsPlayBase()
    return `${warlordsPlayBase()}`;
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
  return siblingBase("VITE_GAME_BASE", 22711, "/game");
}

export function arpgBase(): string {
  return siblingBase("VITE_ARPG_BASE", 5174, "/arpg-game");
}

export function gameWorldUrl(): string {
  return `${gameBase()}/world`;
}

export function gameTutorialUrl(): string {
  return `${gameBase()}/tutorial`;
}

export function arpgLabUrl(): string {
  return arpgBase();
}

/** Danger Room lives inside the arpg combat lab (hold V in-game). */
export function arpgDangerRoomUrl(): string {
  return arpgBase();
}