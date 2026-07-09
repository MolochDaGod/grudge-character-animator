import { create } from "zustand";
import type { RaceId } from "@workspace/character-kit";
import {
  gearToTruth,
  model3dToVisibleMeshes,
  starterVisibleMeshes,
  type Model3DField,
} from "@/lib/model3dBridge";
import {
  applyCharacterToPanel,
  loadOrCreateActiveCharacter,
  panelToCharacterPatch,
  patchCharacter,
  type CharacterRecord,
} from "@/lib/characterTruth";
import { getActiveCharacterId } from "@/lib/grudgeAuth";
import { usePanelStore } from "@/state/panelStore";
import { ensureHeroStarterGear } from "@/lib/hydrateStarterGear";

interface CharacterTruthState {
  ready: boolean;
  syncing: boolean;
  character: CharacterRecord | null;
  model3d: Model3DField | null;
  /** Canonical Grudge6 mesh list for the live character (unarmed + worn gear). */
  visibleMeshes: string[];
  init: (preferredCharacterId?: string | null) => Promise<void>;
  reload: () => Promise<void>;
  syncFromPanel: () => Promise<void>;
  setRaceAndCreate: (race: RaceId) => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let panelSubscribed = false;

function meshesFromPanel(): { meshes: string[]; model3d: Model3DField } {
  const { race, gear } = usePanelStore.getState();
  const { model3d } = gearToTruth(race, gear);
  return {
    meshes: starterVisibleMeshes(race, gear),
    model3d,
  };
}

function scheduleSave(getState: () => CharacterTruthState): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void getState().syncFromPanel();
  }, 800);
}

function ensurePanelSubscription(getState: () => CharacterTruthState): void {
  if (panelSubscribed) return;
  panelSubscribed = true;
  usePanelStore.subscribe((state, prev) => {
    if (state.gear === prev.gear && state.race === prev.race) return;
    const { meshes, model3d } = meshesFromPanel();
    useCharacterTruthStore.setState({ visibleMeshes: meshes, model3d });
    if (getState().character) scheduleSave(getState);
  });
}

export const useCharacterTruthStore = create<CharacterTruthState>((set, get) => ({
  ready: false,
  syncing: false,
  character: null,
  model3d: null,
  visibleMeshes: meshesFromPanel().meshes,

  init: async (preferredCharacterId?: string | null) => {
    const panel = usePanelStore.getState();
    ensurePanelSubscription(get);

    const char = await loadOrCreateActiveCharacter(
      panel.race,
      preferredCharacterId ?? getActiveCharacterId(),
    );
    if (char) {
      const applied = applyCharacterToPanel(char, {
        setRace: panel.setRace,
        setGear: panel.setGear,
        setSelectedLoadout: panel.setSelectedLoadout,
        setLevel: panel.setLevel,
      });
      const starterGear = await ensureHeroStarterGear(usePanelStore.getState().gear);
      usePanelStore.getState().setGear(starterGear);
      const gear = usePanelStore.getState().gear;
      set({
        character: char,
        model3d: applied.model3d,
        visibleMeshes: starterVisibleMeshes(applied.race, gear),
        ready: true,
      });
      return;
    }

    const { meshes, model3d } = meshesFromPanel();
    set({ ready: true, model3d, visibleMeshes: meshes });
  },

  reload: async () => {
    const panel = usePanelStore.getState();
    ensurePanelSubscription(get);
    const char = await loadOrCreateActiveCharacter(panel.race, getActiveCharacterId());
    if (!char) return;
    const applied = applyCharacterToPanel(char, {
      setRace: panel.setRace,
      setGear: panel.setGear,
      setSelectedLoadout: panel.setSelectedLoadout,
      setLevel: panel.setLevel,
    });
    const gear = usePanelStore.getState().gear;
    set({
      character: char,
      model3d: applied.model3d,
      visibleMeshes: starterVisibleMeshes(applied.race, gear),
      ready: true,
    });
  },

  syncFromPanel: async () => {
    const { character } = get();
    if (!character) return;

    const panel = usePanelStore.getState();
    const classId =
      panel.selectedLoadout.kind === "class" ? panel.selectedLoadout.classId : character.classId;

    set({ syncing: true });
    try {
      const patch = panelToCharacterPatch(panel.race, panel.gear, classId);
      const updated = await patchCharacter(character.id, patch);
      const model3d = { ...patch.model3d, ...updated.model3d };
      set({
        character: updated,
        model3d,
        visibleMeshes: starterVisibleMeshes(panel.race, panel.gear),
      });
    } catch (err) {
      console.warn("[characterTruth] save failed:", err);
    } finally {
      set({ syncing: false });
    }
  },

  setRaceAndCreate: async (race: RaceId) => {
    const panel = usePanelStore.getState();
    panel.setRace(race, { resetLoadout: true });
    ensurePanelSubscription(get);

    const char = await loadOrCreateActiveCharacter(race);
    if (!char) {
      const { meshes, model3d } = meshesFromPanel();
      set({ visibleMeshes: meshes, model3d });
      return;
    }

    const applied = applyCharacterToPanel(char, {
      setRace: panel.setRace,
      setGear: panel.setGear,
      setSelectedLoadout: panel.setSelectedLoadout,
      setLevel: panel.setLevel,
    });
    const starterGear = await ensureHeroStarterGear(usePanelStore.getState().gear);
    usePanelStore.getState().setGear(starterGear);
    const gear = usePanelStore.getState().gear;
    set({
      character: char,
      model3d: applied.model3d,
      visibleMeshes: starterVisibleMeshes(applied.race, gear),
    });
  },
}));