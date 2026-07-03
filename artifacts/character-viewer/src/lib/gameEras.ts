/** Multi-era roster slots — mirrors GrudgeBuilder shared/definitions/gameEras.ts */

export type GameEra = "warlords" | "nexus" | "armada";

export const GAME_ERAS: GameEra[] = ["warlords", "nexus", "armada"];

export const ERA_META: Record<
  GameEra,
  { label: string; shortLabel: string; description: string; playUrl: string }
> = {
  warlords: {
    label: "Grudge Warlords",
    shortLabel: "Warlords",
    description: "grudge6 heroes — islands, world map, crafting, MMO",
    playUrl: "https://grudgewarlords.com",
  },
  nexus: {
    label: "Nexus Era",
    shortLabel: "Nexus",
    description: "Season 0 legacy heroes and cNFT roster",
    playUrl: "https://grudgewarlords.com/harvest",
  },
  armada: {
    label: "Grim Armada",
    shortLabel: "Armada",
    description: "Naval commanders and fleet captains",
    playUrl: "https://armada.grudge-studio.com",
  },
};

export function normalizeGameEra(value: unknown): GameEra {
  if (value === "nexus" || value === "armada" || value === "warlords") return value;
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