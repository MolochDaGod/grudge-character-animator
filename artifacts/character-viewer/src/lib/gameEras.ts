/**
 * Multi-era roster — mirrors GrudgeBuilder shared/definitions/gameEras.ts
 *
 * | Era      | Pipeline | Slots | Notes                          |
 * |----------|----------|-------|--------------------------------|
 * | warlords | grudge6  | 4     | Foundry create (this app)      |
 * | nexus    | toon     | 12    | Toon RTS 12 heroes we made     |
 * | voxel    | voxel    | 4     | Voxel / Explorer               |
 * | armada   | —        | 0     | No characters in production    |
 */

export type GameEra = "warlords" | "nexus" | "voxel" | "armada";

export type RenderPipeline = "grudge6" | "toon" | "voxel" | "armada_ship" | "vrm" | "sprite2d";

export const GAME_ERAS: GameEra[] = ["warlords", "nexus", "voxel", "armada"];

export const ERA_META: Record<
  GameEra,
  {
    label: string;
    shortLabel: string;
    description: string;
    playUrl: string;
    slotCount: number;
    pipeline: RenderPipeline;
    charactersEnabled: boolean;
    /** Foundry mesh create only for warlords */
    foundryCreate: boolean;
  }
> = {
  warlords: {
    label: "Grudge Warlords",
    shortLabel: "Warlords",
    description: "4 grudge6 heroes — Foundry create, islands, MMO",
    playUrl: "https://client.grudge-studio.com",
    slotCount: 4,
    pipeline: "grudge6",
    charactersEnabled: true,
    foundryCreate: true,
  },
  nexus: {
    label: "Nexus Era",
    shortLabel: "Nexus",
    description: "12 Toon RTS characters (the 12 we made)",
    playUrl: "https://mine.grudge-studio.com",
    slotCount: 12,
    pipeline: "toon",
    charactersEnabled: true,
    foundryCreate: false,
  },
  voxel: {
    label: "Voxel Era",
    shortLabel: "Voxel",
    description: "4 voxel / Explorer heroes",
    playUrl: "https://mine.grudge-studio.com/#/play?era=voxel",
    slotCount: 4,
    pipeline: "voxel",
    charactersEnabled: true,
    foundryCreate: false,
  },
  armada: {
    label: "Grim Armada",
    shortLabel: "Armada",
    description: "No character roster — ships only",
    playUrl: "https://armada.grudge-studio.com",
    slotCount: 0,
    pipeline: "armada_ship",
    charactersEnabled: false,
    foundryCreate: false,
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
  return "warlords";
}

export function readEraFromUrl(): GameEra {
  if (typeof window === "undefined") return "warlords";
  const era = new URLSearchParams(window.location.search).get("era");
  return normalizeGameEra(era);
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
