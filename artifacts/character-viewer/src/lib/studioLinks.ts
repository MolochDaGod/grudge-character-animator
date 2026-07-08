/** Same-origin paths to sibling production SPAs (grudge-game, arpg-game). */

const DEFAULT_GAME_BASE = "http://localhost:22711/game";
const DEFAULT_ARPG_BASE = "http://localhost:5174/arpg-game";
const PRODUCTION_PORTAL = "https://grudge-studio.com";

/** Map studio subdomains (character.*) to the gaming portal apex for sibling SPAs. */
function productionPortalOrigin(): string | null {
  if (typeof window === "undefined") return null;
  const { protocol, hostname } = window.location;
  if (hostname === "grudge-studio.com" || hostname === "www.grudge-studio.com") {
    return `${protocol}//grudge-studio.com`;
  }
  if (hostname.endsWith(".grudge-studio.com")) {
    return `${protocol}//grudge-studio.com`;
  }
  return null;
}

function siblingBase(envKey: string, localPort: number, path: string): string {
  const env = import.meta.env[envKey] as string | undefined;
  if (env != null && env !== "") return env.replace(/\/$/, "");
  if (typeof window !== "undefined") {
    const { protocol, hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:${localPort}${path}`;
    }
    const portal = productionPortalOrigin();
    if (portal) return `${portal}${path}`;
    return `${protocol}//${hostname}${path}`;
  }
  return envKey === "VITE_GAME_BASE" ? DEFAULT_GAME_BASE : DEFAULT_ARPG_BASE;
}

export function gameBase(): string {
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