// Playable character catalog for the arpg-game lab — the Heavy, WW2 soldier
// colour skins, and the six fantasy race champions. Heavy + soldiers use Mixamo
// FBX clips; races use baked Bip001 JSON locomotion (see raceCharacters.ts).

import { loadHeavy, type LoadedHeavy } from "./heavyLoad";
import { SOLDIER_SKINS, SOLDIER_SKINS_BY_ID, loadSoldier } from "./soldiers";
import { RACE_ASSETS, RACE_IDS, type RaceId } from "./raceAssets";
import { fleetRaceToKitId } from "./deployGrudge6";
import { loadRaceCharacter } from "./raceCharacters";
import { loadRacalvin } from "./racalvinLoad";

export type GameCharacterKind = "heavy" | "soldier" | "race" | "legend";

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
  label: `Toon · ${RACE_ASSETS[id].name}`,
  kind: "race" as const,
  color: RACE_ASSETS[id].color,
}));

export const GAME_CHARACTERS: GameCharacter[] = [
  { id: "heavy", label: "Heavy", kind: "heavy" },
  {
    id: "racalvin",
    label: "Racalvin · Pirate King",
    kind: "legend",
    color: "#ffd066",
  },
  ...SOLDIER_SKINS.map(
    (s): GameCharacter => ({ id: s.id, label: s.label, kind: "soldier" }),
  ),
  ...RACE_CHARACTERS,
];

export const GAME_CHARACTERS_BY_ID: Record<string, GameCharacter> =
  Object.fromEntries(GAME_CHARACTERS.map((c) => [c.id, c]));

export function isRaceCharacterId(id: string): boolean {
  return raceIdFromCharacterId(id) !== null;
}

function raceIdFromCharacterId(id: string): RaceId | null {
  if (!id.startsWith("race-")) return null;
  const raw = id.slice("race-".length);
  if (RACE_ASSETS[raw as RaceId]) return raw as RaceId;
  const kit = fleetRaceToKitId(raw);
  return RACE_ASSETS[kit] ? kit : null;
}

// Load whichever character the given id names. Returns the uniform LoadedHeavy
// shape (group + mixer + meshNames) so callers stay model-agnostic.
export function loadGameCharacter(
  id: string,
  opts: { presetId?: import("./gearPresets").PresetId } = {},
): Promise<LoadedHeavy> {
  if (id === "racalvin") {
    return loadRacalvin().catch(() => loadHeavy()) as Promise<LoadedHeavy>;
  }
  const skin = SOLDIER_SKINS_BY_ID[id];
  if (skin) return loadSoldier(skin);
  const raceId = raceIdFromCharacterId(id);
  if (raceId) return loadRaceCharacter(raceId, { presetId: opts.presetId });
  return loadHeavy();
}