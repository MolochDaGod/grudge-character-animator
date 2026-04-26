import { create } from "zustand";
import type { WeaponType, AnimationClip, MeshSlotId } from "../types/animations";
import { LOCOMOTION_ANIMS } from "../types/animations";
import { RACES, type RaceConfig } from "../types/races";

interface CharacterStore {
  selectedRace: RaceConfig;
  setSelectedRace: (race: RaceConfig) => void;

  selectedTextureUrl: string;
  setSelectedTextureUrl: (url: string) => void;

  currentAnim: AnimationClip;
  setCurrentAnim: (anim: AnimationClip) => void;

  activeWeapon: WeaponType;
  setActiveWeapon: (weapon: WeaponType) => void;

  hiddenMeshes: Set<string>;
  toggleMesh: (meshName: string) => void;
  setMeshVisible: (meshName: string, visible: boolean) => void;

  speed: number;
  setSpeed: (s: number) => void;

  showSkeleton: boolean;
  toggleSkeleton: () => void;

  showWireframe: boolean;
  toggleWireframe: () => void;

  meshNames: string[];
  setMeshNames: (names: string[]) => void;

  isLoading: boolean;
  setIsLoading: (v: boolean) => void;

  loadError: string | null;
  setLoadError: (e: string | null) => void;
}

export const useCharacterStore = create<CharacterStore>((set) => ({
  selectedRace: RACES[0],
  setSelectedRace: (race) =>
    set({
      selectedRace: race,
      selectedTextureUrl: race.textureUrl,
      hiddenMeshes: new Set(),
      meshNames: [],
      isLoading: true,
      loadError: null,
    }),

  selectedTextureUrl: RACES[0].textureUrl,
  setSelectedTextureUrl: (selectedTextureUrl) => set({ selectedTextureUrl }),

  currentAnim: LOCOMOTION_ANIMS[0],
  setCurrentAnim: (anim) => set({ currentAnim: anim }),

  activeWeapon: "unarmed",
  setActiveWeapon: (weapon) => set({ activeWeapon: weapon }),

  hiddenMeshes: new Set(),
  toggleMesh: (meshName) =>
    set((state) => {
      const next = new Set(state.hiddenMeshes);
      if (next.has(meshName)) next.delete(meshName);
      else next.add(meshName);
      return { hiddenMeshes: next };
    }),
  setMeshVisible: (meshName, visible) =>
    set((state) => {
      const next = new Set(state.hiddenMeshes);
      if (visible) next.delete(meshName);
      else next.add(meshName);
      return { hiddenMeshes: next };
    }),

  speed: 1,
  setSpeed: (speed) => set({ speed }),

  showSkeleton: false,
  toggleSkeleton: () => set((s) => ({ showSkeleton: !s.showSkeleton })),

  showWireframe: false,
  toggleWireframe: () => set((s) => ({ showWireframe: !s.showWireframe })),

  meshNames: [],
  setMeshNames: (meshNames) => set({ meshNames }),

  isLoading: true,
  setIsLoading: (isLoading) => set({ isLoading }),

  loadError: null,
  setLoadError: (loadError) => set({ loadError }),
}));
