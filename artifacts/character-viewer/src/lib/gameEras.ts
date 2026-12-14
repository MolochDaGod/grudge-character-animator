/**
 * Multi-era account characters — 4 eras × 4 slots.
 * "Roster" / "hero" / "character" are the same Railway row: characters.id + gameEra.
 * Mirrors GrudgeBuilder shared/definitions/gameEras.ts
 */

export type GameEra = "warlords" | "nexus" | "voxel" | "armada";

export type RenderPipeline = "grudge6" | "toon" | "voxel" | "armada" | "armada_ship" | "vrm" | "sprite2d";

export const GAME_ERAS: GameEra[] = ["warlords", "nexus", "voxel", "armada"];

/** Universal: 4 heroes per account per era (4 selection scenes). */
export const ERA_SLOT_COUNT = 4 as const;

export type EraCreateKind =
  /** grudge6 modular Foundry (race/class/skills → Railway) — Warlords primary */
  | "foundry"
  /** Optional WCS AI avatar + cNFT mint (not modular play mesh) */
  | "wcs"
  /** Hand off to era play surface create */
  | "play";

export const ERA_META: Record<
  GameEra,
  {
    label: string;
    shortLabel: string;
    description: string;
    playUrl: string;
    /** Primary empty-slot create URL (absolute or same-origin path). */
    createUrl: string;
    /** How empty "+" launches create. */
    createKind: EraCreateKind;
    slotCount: number;
    pipeline: RenderPipeline;
    charactersEnabled: boolean;
    /**
     * Foundry mesh path allowed (warlords only).
     * Warlords primary create = Foundry grudge6 modular.
     */
    foundryCreate: boolean;
    sceneTheme: "forge" | "toon" | "voxel" | "naval";
    sceneTitle: string;
  }
> = {
  warlords: {
    label: "Grudge Warlords",
    shortLabel: "Warlords",
    description:
      "Foundry grudge6 modular · Railway UUID · enter lobby / island / tutorial",
    playUrl: "https://client.grudge-studio.com",
    /** Clean create — never captain_quarters cabin deep-link as product home */
    createUrl: "https://character.grudge-studio.com/foundry?era=warlords",
    createKind: "foundry",
    slotCount: ERA_SLOT_COUNT,
    pipeline: "grudge6",
    charactersEnabled: true,
    foundryCreate: true,
    sceneTheme: "forge",
    sceneTitle: "WARLORDS CREW",
  },
  nexus: {
    label: "Nexus Era",
    shortLabel: "Nexus",
    description:
      "toon pipeline · 4-slot create/select · shared anim/blend/Spar bank (same as Warlords)",
    playUrl: "https://mine.grudge-studio.com",
    createUrl: "https://character.grudge-studio.com/?era=nexus&mode=create",
    createKind: "play",
    slotCount: ERA_SLOT_COUNT,
    pipeline: "toon",
    charactersEnabled: true,
    foundryCreate: false,
    sceneTheme: "toon",
    sceneTitle: "NEXUS SQUAD",
  },
  voxel: {
    label: "Voxel Era",
    shortLabel: "Voxel",
    description:
      "4character pack (Explorer / Brute / Striker / Skeleton) · GRUDOX play",
    playUrl: "https://mineloader.grudge-studio.com/#/play?era=voxel",
    createUrl: "https://character.grudge-studio.com/?era=voxel",
    createKind: "play",
    slotCount: ERA_SLOT_COUNT,
    pipeline: "voxel",
    charactersEnabled: true,
    foundryCreate: false,
    sceneTheme: "voxel",
    sceneTitle: "GATHER YOUR BAND",
  },
  armada: {
    label: "Grim Armada",
    shortLabel: "Armada",
    description: "armada pipeline · 4-slot create/select for play systems",
    playUrl: "https://armada.grudge-studio.com",
    createUrl: "https://character.grudge-studio.com/?era=armada&mode=create",
    createKind: "play",
    slotCount: ERA_SLOT_COUNT,
    pipeline: "armada",
    charactersEnabled: true,
    foundryCreate: false,
    sceneTheme: "naval",
    sceneTitle: "ARMADA CREW",
  },
};

export function normalizeGameEra(value: unknown): GameEra {
  const v = String(value || "")
    .toLowerCase()
    .trim();
  if (v === "nexus" || v === "armada" || v === "warlords" || v === "voxel") return v;
  if (v === "toon" || v === "toon_rts" || v === "rts_toon") return "nexus";
  if (v === "vox" || v === "explorer" || v === "grudox") return "voxel";
  if (v === "gcs" || v === "warlord" || v === "grudge6") return "warlords";
  if (v === "naval" || v === "ship") return "armada";
  return "warlords";
}

export function readEraFromUrl(): GameEra {
  if (typeof window === "undefined") return "warlords";
  return normalizeGameEra(new URLSearchParams(window.location.search).get("era"));
}

const ERA_KEY = "gcs_game_era";

export function readStoredEra(): GameEra {
  if (typeof window === "undefined") return "warlords";
  return normalizeGameEra(localStorage.getItem(ERA_KEY) || readEraFromUrl());
}

export function persistEra(era: GameEra): void {
  if (typeof window === "undefined") return;
  const normalized = normalizeGameEra(era);
  localStorage.setItem(ERA_KEY, normalized);
  const url = new URL(window.location.href);
  url.searchParams.set("era", normalized);
  window.history.replaceState({}, "", url.pathname + url.search + url.hash);
}

export function eraAllowsCharacters(era: GameEra): boolean {
  return ERA_META[era].charactersEnabled && ERA_META[era].slotCount > 0;
}

export function defaultPipelineForEra(era: GameEra): RenderPipeline {
  return ERA_META[era].pipeline;
}

/**
 * Voxel-era play destinations (canvas buttons on character.grudge-studio.com/?era=voxel).
 * Routes into GRUDOX Z-Brawl buildings / survival and Mine-Loader — not Warlords.
 */
export type VoxelPlayDestId =
  | "zbrawl_city"
  | "zbrawl"
  | "mineloader"
  | "grudox";

export type VoxelPlayDest = {
  id: VoxelPlayDestId;
  label: string;
  hint: string;
  /** Absolute URL; append characterId/sso in EntryPage */
  url: string;
};

export const VOXEL_PLAY_DESTS: readonly VoxelPlayDest[] = [
  {
    id: "zbrawl_city",
    label: "Z-Brawl City",
    hint: "Voxel city SPA · streets · combat · SI buildings",
    url: "https://grudox.grudge-studio.com/voxgrudge/z-brawl/",
  },
  {
    id: "zbrawl",
    label: "Last Light Survival",
    hint: "Ghost-shell homes · rooms · doors · loot · build/shoot",
    // Worker serves survival cabinet (not city SPA rewrite)
    url: "https://grudox.grudge-studio.com/voxgrudge/last-light.html",
  },
  {
    id: "mineloader",
    label: "Mine-Loader Play",
    hint: "Worlds · harvest · third-person explorer",
    url: "https://mineloader.grudge-studio.com/#/play?era=voxel",
  },
  {
    id: "grudox",
    label: "GRUDOX Hub",
    hint: "Minecraft-style 4-slot voxel launcher",
    url: "https://grudox.grudge-studio.com/",
  },
] as const;

/** Build handoff URL with characterId + era + from=gcs for voxel hosts. */
export function voxelDestUrl(
  dest: VoxelPlayDest,
  characterId?: string | null,
  kit?: string | null,
): string {
  const id = characterId ? encodeURIComponent(characterId) : "";
  const kitId = kit ? encodeURIComponent(String(kit)) : "";
  const q = [
    id ? `characterId=${id}` : "",
    "era=voxel",
    "from=gcs",
    kitId ? `kit=${kitId}` : "",
  ]
    .filter(Boolean)
    .join("&");
  if (dest.url.includes("#/")) {
    const [origin, hash] = dest.url.split("#");
    const h = hash || "";
    return `${origin}#${h}${h.includes("?") ? "&" : "?"}${q}`;
  }
  const join = dest.url.includes("?") ? "&" : "?";
  return `${dest.url}${join}${q}`;
}
