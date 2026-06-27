// Lab-local state for the additive "Grudges" tab (the Heavy character preview).
// Kept entirely separate from useCharacterStore / useGrudgeStore so the grudge6
// runtime is never mutated — the tab is purely additive.
import { create } from "zustand";

interface HeavyState {
  /** Selected grudges character id (GAME_CHARACTERS: "heavy" | "soldier-*"). */
  charId: string;
  /** Clip key (`<pack>/<file>`) currently previewed, or null = idle. */
  previewKey: string | null;
  loaded: boolean;
  error: string | null;
  /** Show the defined collider box + root footprint around the character. */
  showCollider: boolean;
  /** Switch character; resets the preview so the new model starts at idle. */
  setCharId: (id: string) => void;
  setPreviewKey: (key: string | null) => void;
  setLoaded: (v: boolean) => void;
  setError: (msg: string | null) => void;
  setShowCollider: (v: boolean) => void;
}

export const useHeavyStore = create<HeavyState>((set) => ({
  charId: "heavy",
  previewKey: null,
  loaded: false,
  error: null,
  showCollider: true,
  setCharId: (id) => set({ charId: id, previewKey: null }),
  setPreviewKey: (key) => set({ previewKey: key }),
  setLoaded: (v) => set({ loaded: v }),
  setError: (msg) => set({ error: msg }),
  setShowCollider: (v) => set({ showCollider: v }),
}));
