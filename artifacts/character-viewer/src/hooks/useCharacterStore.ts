import { create } from "zustand";
import type { WeaponType, AnimationClip } from "../types/animations";
import { LOCOMOTION_ANIMS } from "../types/animations";
import { DEFAULT_VISIBLE_MESHES, ALL_MESHES, getMeshesByCategory, type MeshCategory } from "../types/meshes";

const ALL_MESH_IDS = ALL_MESHES.map((m) => m.id);

function buildDefaultHidden(): Set<string> {
  const hidden = new Set<string>();
  for (const id of ALL_MESH_IDS) {
    if (!DEFAULT_VISIBLE_MESHES.has(id)) hidden.add(id);
  }
  return hidden;
}

interface CharacterStore {
  currentAnim: AnimationClip;
  setCurrentAnim: (anim: AnimationClip) => void;

  activeWeapon: WeaponType;
  setActiveWeapon: (weapon: WeaponType) => void;

  hiddenMeshes: Set<string>;
  toggleMesh: (meshName: string) => void;
  setMeshVisible: (meshName: string, visible: boolean) => void;
  showOnlyInCategory: (category: MeshCategory, meshId: string) => void;
  resetToDefault: () => void;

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
  currentAnim: LOCOMOTION_ANIMS[0],
  setCurrentAnim: (anim) => set({ currentAnim: anim }),

  activeWeapon: "unarmed",
  setActiveWeapon: (weapon) => set({ activeWeapon: weapon }),

  hiddenMeshes: buildDefaultHidden(),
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
  showOnlyInCategory: (category, meshId) =>
    set((state) => {
      const siblings = getMeshesByCategory(category).map((m) => m.id);
      const next = new Set(state.hiddenMeshes);
      for (const id of siblings) {
        if (id === meshId) next.delete(id);
        else next.add(id);
      }
      return { hiddenMeshes: next };
    }),
  resetToDefault: () => set({ hiddenMeshes: buildDefaultHidden() }),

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
