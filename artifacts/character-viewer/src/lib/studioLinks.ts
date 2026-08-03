/** Warlords play targets — Foundry only creates heroes that enter live play. */

const DEFAULT_GAME_BASE = "http://localhost:22711/game";
const DEFAULT_ARPG_BASE = "http://localhost:5174/arpg-game";

/** Canonical Warlords production SPA (product host). client.* is legacy alias. */
const WARLORDS_ORIGIN = "https://grudgewarlords.com";
const WARLORDS_ORIGIN_LEGACY = "https://client.grudge-studio.com";
const ARPG_ORIGIN = "https://arpg.grudge-studio.com";

const BROKEN_HOST_RE =
  /(^|\.)codex\.grudge-studio\.com$|(^)grudge-studio\.com$|(^|\.)warlord-genesis\.vercel\.app$/i;

function isUsableOrigin(raw: string | undefined | null): raw is string {
  if (raw == null || raw === "") return false;
  try {
    const u = new URL(raw.includes("://") ? raw : `https://${raw}`);
    if (BROKEN_HOST_RE.test(u.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function stripSlash(s: string): string {
  return s.replace(/\/$/, "");
}

export function warlordsPlayBase(): string {
  const env = import.meta.env.VITE_WARLORDS_URL as string | undefined;
  if (isUsableOrigin(env)) return stripSlash(env);

  if (typeof window !== "undefined") {
    const { protocol, hostname } = window.location;
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return `${protocol}//${hostname}:5000`;
    }
    // Foundry host must hand off to product Warlords app — never stay on character.*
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

/** @deprecated alias — prefer warlordsPlayBase() */
export function warlordsLegacyPlayBase(): string {
  return WARLORDS_ORIGIN_LEGACY;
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

/**
 * Live play destinations after Foundry create / 4-slot select.
 *
 * First voyage (account tutorial incomplete — enforced on Warlords SPA):
 *   default bridge /airship → redirects to /tutorial until complete.
 * After tutorial (and every later hero):
 *   /airship → /home-island
 *
 * Ops: info.grudge-studio.com/WORLD_MAP.html
 */
export type WarlordsPlayDest =
  | "airship"
  | "home_island"
  | "tutorial"
  | "lobby"
  | "zone"
  | "world";

/**
 * Default post-create handoff = /airship bridge on grudgewarlords.com.
 * Warlords airship-handoff routes first voyage → tutorial, later → home island.
 * Prefer explicit "tutorial" chip for first-create UX when returnTo is absent.
 */
export const DEFAULT_WARLORDS_PLAY_DEST: WarlordsPlayDest = "airship";

export function warlordsPlayPath(dest: WarlordsPlayDest, opts?: { sector?: string }): string {
  const sector = opts?.sector ?? "haven_shore";
  switch (dest) {
    case "airship":
      // Canonical bridge (not /combat) — GrudgeBuilder airship-handoff SSOT
      return "/airship";
    case "tutorial":
      return "/tutorial";
    case "home_island":
      // Home after tutorial; SPA gates if tutorial incomplete
      return "/home-island";
    case "lobby":
      return "/island-3d?mode=lobby&map=pirate-islands&skipIntro=1";
    case "zone":
      return `/play?mode=zone&sector=${encodeURIComponent(sector)}&worldSeed=grudge-world-1&skipIntro=1`;
    case "world":
      return "/world";
    default:
      return "/airship";
  }
}

export function warlordsPlayUrl(
  dest: WarlordsPlayDest,
  opts?: { characterId?: string | null; sector?: string },
): string {
  const base = stripSlash(warlordsPlayBase());
  const pathAndQuery = warlordsPlayPath(dest, opts);
  const [pathname, query = ""] = pathAndQuery.split("?");
  const u = new URL(base);
  u.pathname = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (query) {
    new URLSearchParams(query).forEach((v, k) => u.searchParams.set(k, v));
  }
  if (opts?.characterId) {
    u.searchParams.set("characterId", opts.characterId);
    u.searchParams.set("from", "gcs");
  }
  return u.href;
}

export function gameWorldUrl(): string {
  return warlordsPlayUrl("world");
}

export function gameTutorialUrl(): string {
  return warlordsPlayUrl("tutorial");
}

export function gameHomeIslandUrl(characterId?: string | null): string {
  return warlordsPlayUrl("home_island", { characterId });
}

export function gameLobbyUrl(characterId?: string | null): string {
  return warlordsPlayUrl("lobby", { characterId });
}

export function gameZoneUrl(sector = "haven_shore", characterId?: string | null): string {
  return warlordsPlayUrl("zone", { sector, characterId });
}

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

export function arpgDangerRoomUrl(): string {
  return `${arpgBase()}/?panel=danger`;
}

/** Persist active character for Warlords client localStorage keys. */
export function setActiveCharacterLocal(characterId: string): void {
  if (typeof window === "undefined") return;
  const grudgeId = localStorage.getItem("grudge_account_id") || "guest";
  localStorage.setItem("grudge_active_character", characterId);
  localStorage.setItem(`gruda_active_character_${grudgeId}`, characterId);
  localStorage.setItem("gruda_active_character_guest", characterId);
}
