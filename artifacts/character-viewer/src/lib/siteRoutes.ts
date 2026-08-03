/**
 * Hardened Foundry / Character Studio pages, slugs, and account→play URLs.
 *
 * SSOT for browser navigation. Do not invent ad-hoc paths in components.
 * Product law: Foundry creates; client.grudge-studio.com plays.
 */
import {
  FORGE_STUDIO_URL,
  warlordsForgeEditUrl,
  warlordsFoundryCreateUrl,
  warlordsSceneOpenUrl,
  WARLORDS_SCENE,
  PATTERN_ERA,
} from "./eraScenePattern";
import {
  warlordsPlayBase,
  warlordsPlayPath,
  warlordsPlayUrl,
  type WarlordsPlayDest,
  setActiveCharacterLocal,
} from "./studioLinks";

/** Canonical app host (production). */
export const CHARACTER_ORIGIN = "https://character.grudge-studio.com";
export const PLAY_ORIGIN = "https://client.grudge-studio.com";
export const AUTH_ORIGIN = "https://id.grudge-studio.com";
export const FORGE_ORIGIN = FORGE_STUDIO_URL;

/**
 * Product + lab page slugs (pathnames only).
 * Lab routes require ?studio=1 in product nav; deep links still work.
 */
export const SITE_PAGES = {
  /** 4-slot My Heroes hub */
  heroes: {
    path: "/",
    slug: "heroes",
    title: "My Heroes",
    role: "select",
    eraQuery: true,
  },
  /** Create warlord */
  foundry: {
    path: "/foundry",
    slug: "foundry",
    title: "Foundry",
    role: "create",
    eraQuery: true,
  },
  /** Pure The Grudge scene */
  sceneWarlords: {
    path: "/scene/warlords",
    slug: "scene-warlords",
    title: "The Grudge Scene",
    role: "scene",
    eraQuery: true,
  },
  /** 24-hero prefab catalog */
  roster: {
    path: "/roster",
    slug: "roster",
    title: "Prefab Roster",
    role: "catalog",
    eraQuery: false,
  },
  /**
   * Local learn surface — race kit + Unity-parity equipment + 24 prefabs.
   * Uses local /assets/* FBX first, then CDN.
   */
  prefabLab: {
    path: "/prefab",
    slug: "prefab-lab",
    title: "Prefab Lab",
    role: "learn",
    eraQuery: false,
  },
  /** Optional gear/anim lab */
  viewer: {
    path: "/viewer",
    slug: "viewer",
    title: "3D Lab",
    role: "lab",
    eraQuery: false,
  },
  retarget: {
    path: "/retarget-lab",
    slug: "retarget",
    title: "Retarget Lab",
    role: "lab",
    eraQuery: false,
  },
  admin: {
    path: "/admin",
    slug: "admin",
    title: "Anim Pipeline",
    role: "admin",
    eraQuery: false,
  },
} as const;

export type SitePageId = keyof typeof SITE_PAGES;

/** Legacy path → canonical (never drop bookmarks). */
export const LEGACY_PATH_ALIASES: Record<string, string> = {
  "/selector": "/foundry",
  "/character": "/foundry",
  "/studio": "/foundry",
  "/lab": "/viewer",
  "/prefabs": "/prefab",
  "/learn": "/prefab",
  "/equipment": "/prefab",
};

/** Max free heroes per era (product law). */
export const ERA_FREE_SLOTS = 4;

/** Hardened play destinations for account browser systems. */
export const PLAY_DEST_SLUGS: Record<
  WarlordsPlayDest,
  { slug: string; path: string; label: string }
> = {
  airship: { slug: "airship", path: "/airship", label: "Airship" },
  home_island: { slug: "home-island", path: "/home-island", label: "Home Island" },
  tutorial: { slug: "tutorial", path: "/tutorial", label: "Tutorial (first voyage)" },
  lobby: {
    slug: "lobby",
    path: "/island-3d?mode=lobby&map=pirate-islands&skipIntro=1",
    label: "Pirate Lobby",
  },
  zone: {
    slug: "zone",
    path: "/play?mode=zone&sector=haven_shore&worldSeed=grudge-world-1&skipIntro=1",
    label: "Open Zone",
  },
  world: { slug: "world", path: "/world", label: "World" },
};

export interface AccountPlayHandoff {
  characterId: string;
  dest: WarlordsPlayDest;
  sector?: string;
  from?: string;
}

/**
 * Build the canonical account→play URL for browser handoff.
 * Always includes characterId + from=gcs so client never invents create loops.
 */
export function buildAccountPlayUrl(h: AccountPlayHandoff): string {
  const base = warlordsPlayBase();
  const path = warlordsPlayPath(h.dest, { sector: h.sector });
  const u = new URL(path, base.endsWith("/") ? base : `${base}/`);
  // warlordsPlayPath may already be absolute-ish; rebuild cleanly:
  const full = warlordsPlayUrl(h.dest, {
    characterId: h.characterId,
    sector: h.sector,
  });
  return full;
}

/** Activate character in local storage (account-scoped keys). */
export function commitActiveCharacter(characterId: string): void {
  setActiveCharacterLocal(characterId);
}

/** Build Foundry URL for a free create slot. */
export function buildCreateUrl(opts?: {
  era?: string;
  slot?: number;
  origin?: string;
}): string {
  return warlordsFoundryCreateUrl(opts?.slot, opts?.origin);
}

/** Scene open / Forge edit helpers re-exported for one import site. */
export const SceneLinks = {
  openWarlords: warlordsSceneOpenUrl,
  editInForge: warlordsForgeEditUrl,
  forgeHome: () => FORGE_ORIGIN,
  sceneId: WARLORDS_SCENE.id,
  era: PATTERN_ERA,
} as const;

/** Resolve pathname against hardened table (+ legacy). */
export function resolveSitePath(pathname: string): {
  pageId: SitePageId | null;
  canonical: string;
  legacy: boolean;
} {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (LEGACY_PATH_ALIASES[clean]) {
    const canon = LEGACY_PATH_ALIASES[clean];
    const pageId =
      (Object.entries(SITE_PAGES).find(([, p]) => p.path === canon)?.[0] as SitePageId) ??
      null;
    return { pageId, canonical: canon, legacy: true };
  }
  for (const [id, def] of Object.entries(SITE_PAGES) as [SitePageId, (typeof SITE_PAGES)[SitePageId]][]) {
    if (def.path === clean) return { pageId: id, canonical: clean, legacy: false };
  }
  return { pageId: null, canonical: clean, legacy: false };
}

/** Query contract for account play systems (browser). */
export const ACCOUNT_PLAY_QUERY = {
  characterId: "characterId",
  from: "from",
  era: "era",
  dest: "dest",
  slot: "slot",
  mode: "mode",
  returnTo: "returnTo",
  studio: "studio",
} as const;

export const ACCOUNT_PLAY_FROM_VALUE = "gcs" as const;
