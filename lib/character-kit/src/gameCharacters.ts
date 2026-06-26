// Playable character catalog for the arpg-game lab — the Heavy plus every WW2
// soldier colour skin. All entries share the Heavy clip set (the soldier rig is
// prefix-retargeted to "mixamorig:" so Mixamo clips drive it), so the controller
// is identical regardless of which model is selected.

import { loadHeavy, type LoadedHeavy } from "./heavyLoad";
import { SOLDIER_SKINS, SOLDIER_SKINS_BY_ID, loadSoldier } from "./soldiers";

export type GameCharacterKind = "heavy" | "soldier";

export interface GameCharacter {
  /** Stable id used by the persisted character picker. */
  id: string;
  label: string;
  kind: GameCharacterKind;
}

export const GAME_CHARACTERS: GameCharacter[] = [
  { id: "heavy", label: "Heavy", kind: "heavy" },
  ...SOLDIER_SKINS.map(
    (s): GameCharacter => ({ id: s.id, label: s.label, kind: "soldier" }),
  ),
];

export const GAME_CHARACTERS_BY_ID: Record<string, GameCharacter> =
  Object.fromEntries(GAME_CHARACTERS.map((c) => [c.id, c]));

// Load whichever character the given id names. Returns the uniform LoadedHeavy
// shape (group + mixer + meshNames) so callers stay model-agnostic.
export function loadGameCharacter(id: string): Promise<LoadedHeavy> {
  const skin = SOLDIER_SKINS_BY_ID[id];
  if (skin) return loadSoldier(skin);
  return loadHeavy();
}
