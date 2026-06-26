// Lab-local state for the additive "Grudges" tab (the Heavy character preview).
// Kept entirely separate from useCharacterStore / useGrudgeStore so the grudge6
// runtime is never mutated — the tab is purely additive.
import { create } from "zustand";

interface HeavyState {
  /** Clip key (`<pack>/<file>`) currently previewed on the Heavy, or null = idle. */
  previewKey: string | null;
  loaded: boolean;
  error: string | null;
  setPreviewKey: (key: string | null) => void;
  setLoaded: (v: boolean) => void;
  setError: (msg: string | null) => void;
}

export const useHeavyStore = create<HeavyState>((set) => ({
  previewKey: null,
  loaded: false,
  error: null,
  setPreviewKey: (key) => set({ previewKey: key }),
  setLoaded: (v) => set({ loaded: v }),
  setError: (msg) => set({ error: msg }),
}));
