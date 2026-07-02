import { GAME_LOBBY_URL } from "@workspace/fleet-urls";
import type { ClassId } from "../types/grudgeClasses";

const DEV_LOBBY = "http://127.0.0.1:22711/game/world";

/** Preset ids the /world page accepts via `?preset=` (matches grudge-game loadoutPreset). */
const CLASS_TO_PRESET: Record<ClassId, string> = {
  mage: "mage",
  warrior: "warrior",
  ranger: "ranger",
  worge: "knight",
};

function lobbyBaseUrl(): string {
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") return DEV_LOBBY;
  }
  return GAME_LOBBY_URL;
}

export function presetFromViewerHandoff(
  classId: ClassId | null,
  harvestMode: boolean,
): string {
  if (harvestMode) return "unarmed";
  if (!classId) return "warrior";
  return CLASS_TO_PRESET[classId] ?? "warrior";
}

/** Cross-origin hand-off from the lab viewer into the live 3D lobby map. */
export function buildGameLobbyUrl(opts: {
  race: string;
  classId: ClassId | null;
  harvestMode: boolean;
}): string {
  const url = new URL(lobbyBaseUrl());
  url.searchParams.set("race", opts.race);
  url.searchParams.set("preset", presetFromViewerHandoff(opts.classId, opts.harvestMode));
  return url.toString();
}