import type { RaceId } from "@workspace/character-kit";
import { RACE_IDS } from "@workspace/character-kit";
import { PREFAB_BY_ID, prefabGrudgeId } from "@workspace/game-content";
import { usePanelStore } from "@/state/panelStore";
import { applyViewerLaunchBuild } from "@/lib/applyViewerLaunch";
import { TUTORIAL_MODE_KEY } from "@workspace/game-content";
import { EDITOR_LAUNCH_KEY } from "./hudConfig";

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
 * Hydrate panelStore from URL params and the viewer one-shot sessionStorage payload.
 * Used when metaverse, the character-viewer, or /tutorial hands off to /game/world.
 */
export function applyWorldLaunchParams(
  search = window.location.search,
  pathname = typeof window !== "undefined" ? window.location.pathname : "",
): void {
  const params = new URLSearchParams(search);
  const { setRace, setSelectedLoadout, setActiveEntityId, setActivePrefabId, setMainPanelOpen } =
    usePanelStore.getState();

  const panelParam = params.get("panel");
  const editParam = params.get("edit");
  const openMainPanel =
    panelParam === "open" || panelParam === "1" || panelParam === "true";
  const openEditorDock =
    openMainPanel ||
    editParam === "open" ||
    editParam === "1" ||
    editParam === "true" ||
    params.get("vfx") === "1";

  if (openMainPanel) {
    setMainPanelOpen(true);
  }
  if (openEditorDock && typeof sessionStorage !== "undefined") {
    sessionStorage.setItem(EDITOR_LAUNCH_KEY, "1");
  }

  if (pathname.includes("/tutorial")) {
    sessionStorage.setItem(TUTORIAL_MODE_KEY, "1");
  }

  // Viewer sessionStorage handoff wins over bare URL params when present.
  const fromViewer = applyViewerLaunchBuild();

  if (!fromViewer) {
    const raceParam = params.get("race");
    if (raceParam) {
      const race = resolveRaceParam(raceParam);
      if (race) setRace(race);
    }

    const classParam = params.get("class");
    if (classParam && VALID_CLASSES.has(classParam)) {
      setSelectedLoadout({ kind: "class", classId: classParam });
    }

    const charParam = params.get("char");
    if (charParam) setActiveEntityId(charParam);

    const prefabParam = params.get("prefab");
    if (prefabParam) {
      const p = PREFAB_BY_ID[prefabParam];
      if (p) {
        setRace(resolveRaceParam(p.raceId) ?? "western-kingdoms");
        setSelectedLoadout({ kind: "class", classId: p.classId });
        setActiveEntityId(prefabGrudgeId(p));
        setActivePrefabId(p.id);
      }
    }
  }

  if (params.get("mode") === "tutorial") {
    sessionStorage.setItem(TUTORIAL_MODE_KEY, "1");
  }
}