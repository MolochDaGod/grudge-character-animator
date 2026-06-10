// Deriving a stable GRUDGE ID for the in-world character (Task #12 / T003).
//
// Durable AI-driven customisation (skill bindings + VFX overrides) is scoped per
// character by GRUDGE ID. The /world character is built from the panel store's
// loadout (class) + race, so we map those ids onto an EntitySpec and reuse the
// canonical specGrudgeId() so the same build always resolves to the same id.

import {
  makeEntitySpec,
  specGrudgeId,
  type ClassId,
  type EntityRaceId,
} from "@workspace/game-content";
import type { RaceId } from "@workspace/character-kit";
import type { LoadoutSelection } from "@/state/panelStore";

// character-kit RaceId ("barbarians"/"high-elves"/…) → spec EntityRaceId.
const RACE_TO_ENTITY: Record<RaceId, EntityRaceId> = {
  barbarians: "barbarian",
  dwarves: "dwarf",
  "high-elves": "elf",
  orcs: "orc",
  undead: "undead",
  "western-kingdoms": "human",
};

const VALID_CLASSES: readonly ClassId[] = ["mage", "warrior", "ranger", "worge"];

function classFromLoadout(loadout: LoadoutSelection): ClassId {
  if (loadout.kind === "class" && VALID_CLASSES.includes(loadout.classId as ClassId)) {
    return loadout.classId as ClassId;
  }
  // Harvest loadouts (and anything unmapped) fall back to warrior.
  return "warrior";
}

/** Stable GRUDGE ID for the current /world build (race + loadout class). */
export function worldGrudgeId(race: RaceId, loadout: LoadoutSelection): string {
  const spec = makeEntitySpec({
    race: RACE_TO_ENTITY[race] ?? "human",
    class: classFromLoadout(loadout),
  });
  return specGrudgeId(spec);
}
