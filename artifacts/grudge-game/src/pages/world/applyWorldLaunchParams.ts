import type { RaceId } from "@workspace/character-kit";
import { RACE_IDS } from "@workspace/character-kit";
import { BARE_HAND_TOOL } from "@workspace/game-content";
import { EMPTY_GEAR } from "@/lib/inventory";
import { usePanelStore } from "@/state/panelStore";

/** Metaverse / Warlords race ids → character-kit RaceId. */
const METAVERSE_RACE_ALIASES: Record<string, RaceId> = {
  human: "western-kingdoms",
  barbarian: "barbarians",
  elf: "high-elves",
  dwarf: "dwarves",
  orc: "orcs",
  undead: "undead",
  worge: "barbarians",
};

const VALID_CLASSES = new Set(["warrior", "mage", "ranger", "worg"]);

function resolveRaceParam(raw: string): RaceId | null {
  if (RACE_IDS.includes(raw as RaceId)) return raw as RaceId;
  return METAVERSE_RACE_ALIASES[raw] ?? null;
}

/**
 * Hydrate panelStore from ?race=&class=&char= launch params.
 * Used when metaverse (or any external launcher) hands off to /game/world.
 */
export function applyWorldLaunchParams(search = window.location.search): void {
  const params = new URLSearchParams(search);
  const { setRace, setSelectedLoadout, setActiveEntityId } = usePanelStore.getState();

  const raceParam = params.get("race");
  const classParam = params.get("class");
  const hasClass = !!(classParam && VALID_CLASSES.has(classParam));

  if (raceParam) {
    const race = resolveRaceParam(raceParam);
    if (race) {
      setRace(race);
      if (!hasClass) {
        setSelectedLoadout({ kind: "harvest", toolId: BARE_HAND_TOOL.id });
        usePanelStore.getState().setGear(EMPTY_GEAR);
      }
    }
  }

  if (hasClass) {
    setSelectedLoadout({ kind: "class", classId: classParam! });
  }

  const charParam = params.get("char");
  if (charParam) setActiveEntityId(charParam);
}