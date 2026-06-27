// Playable character catalog for the arpg-game lab — the Heavy, WW2 soldier
// colour skins, and the six fantasy race champions. All entries share the Heavy
// clip set (soldiers: mixamorig1→mixamorig rename; races: Bip001→mixamorig
// rename), so the TPS controller is identical regardless of which model is selected.

import { loadHeavy, type LoadedHeavy } from "./heavyLoad";
import { SOLDIER_SKINS, SOLDIER_SKINS_BY_ID, loadSoldier } from "./soldiers";
import { RACE_ASSETS, RACE_IDS, type RaceId } from "./raceAssets";
import { loadRaceCharacter } from "./raceCharacters";

export type GameCharacterKind = "heavy" | "soldier" | "race";

export interface GameCharacter {
  /** Stable id used by the persisted character picker. */
  id: string;
  label: string;
  kind: GameCharacterKind;
  /** UI accent for the model picker (race theme colour). */
  color?: string;
}

const RACE_CHARACTERS: GameCharacter[] = RACE_IDS.map((id) => ({
  id: `race-${id}`,
  label: RACE_ASSETS[id].name,
  kind: "race" as const,
  color: RACE_ASSETS[id].color,
}));

export const GAME_CHARACTERS: GameCharacter[] = [
  { id: "heavy", label: "Heavy", kind: "heavy" },
  ...SOLDIER_SKINS.map(
    (s): GameCharacter => ({ id: s.id, label: s.label, kind: "soldier" }),
  ),
  ...RACE_CHARACTERS,
];

export const GAME_CHARACTERS_BY_ID: Record<string, GameCharacter> =
  Object.fromEntries(GAME_CHARACTERS.map((c) => [c.id, c]));

function raceIdFromCharacterId(id: string): RaceId | null {
  if (!id.startsWith("race-")) return null;
  const raceId = id.slice("race-".length) as RaceId;
  return RACE_ASSETS[raceId] ? raceId : null;
}

// Load whichever character the given id names. Returns the uniform LoadedHeavy
// shape (group + mixer + meshNames) so callers stay model-agnostic.
export function loadGameCharacter(id: string): Promise<LoadedHeavy> {
  const skin = SOLDIER_SKINS_BY_ID[id];
  if (skin) return loadSoldier(skin);
  const raceId = raceIdFromCharacterId(id);
  if (raceId) return loadRaceCharacter(raceId);
  return loadHeavy();
}
