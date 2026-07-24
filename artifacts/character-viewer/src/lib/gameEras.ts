/**
 * Multi-era roster — 4 eras × 4 character slots each.
 * Mirrors GrudgeBuilder shared/definitions/gameEras.ts
 */

export type GameEra = "warlords" | "nexus" | "voxel" | "armada";

export type RenderPipeline = "grudge6" | "toon" | "voxel" | "armada" | "armada_ship" | "vrm" | "sprite2d";

export const GAME_ERAS: GameEra[] = ["warlords", "nexus", "voxel", "armada"];

/** Universal: 4 heroes per account per era (4 selection scenes). */
export const ERA_SLOT_COUNT = 4 as const;

export type EraCreateKind =
  /** WCS UI → GrudgeBuilder API: AI avatar + cNFT + account UUID */
  | "wcs"
  /** Optional grudge6 mesh/kit attach (not primary account create) */
  | "foundry"
  /** Hand off to era play surface create */
  | "play";

export const ERA_META: Record<
  GameEra,
  {
    label: string;
    shortLabel: string;
    description: string;
    playUrl: string;
    /** Primary empty-slot create URL (absolute). */
    createUrl: string;
    /** How empty "+" launches create. */
    createKind: EraCreateKind;
    slotCount: number;
    pipeline: RenderPipeline;
    charactersEnabled: boolean;
    /**
     * Foundry mesh path allowed (warlords only).
     * Not the primary create — WCS + cNFT is primary for Warlords.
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
      "WCS create · AI avatar cNFT · account UUID · grudge6 play mesh",
    playUrl: "https://client.grudge-studio.com",
    createUrl:
      "https://wcs.grudge-studio.com/character-creation?era=warlords",
    createKind: "wcs",
    slotCount: ERA_SLOT_COUNT,
    pipeline: "grudge6",
    charactersEnabled: true,
    /** Mesh kit only — primary create is WCS/cNFT */
    foundryCreate: true,
    sceneTheme: "forge",
    sceneTitle: "WARLORDS CREW",
  },
  nexus: {
    label: "Nexus Era",
    shortLabel: "Nexus",
    description: "toon pipeline · 4-slot create/select",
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
    description: "voxel pipeline · 4-slot create/select",
    playUrl: "https://mine.grudge-studio.com/#/play?era=voxel",
    createUrl: "https://character.grudge-studio.com/?era=voxel&mode=create",
    createKind: "play",
    slotCount: ERA_SLOT_COUNT,
    pipeline: "voxel",
    charactersEnabled: true,
    foundryCreate: false,
    sceneTheme: "voxel",
    sceneTitle: "VOXEL PARTY",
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
