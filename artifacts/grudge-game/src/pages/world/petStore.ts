import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { PET_IDS, type PetId } from "./pets";

/* ============================================================================
 * Ranger beast-companion state for the 3D world (/game/world).
 *
 * The ranger's class signature (analogous to the worge grimoire in formStore):
 * a chosen pet that follows the hero around the world. The durable slice (the
 * selected companion + which pets are unlocked) persists; the picker-open flag
 * is transient runtime UI.
 *
 * Drives PetLayer: when `selectedPetId` is non-null its GLB loads and trails the
 * player; null = no companion. Picked from CompanionHud (click — never a global
 * hotkey, since /world reserves Digit1-5 for skills and Shift for sprint).
 * ========================================================================== */

export interface PetState {
  // ── Durable (persisted) ─────────────────────────────────────────────────────
  /** null = no companion; otherwise the active pet. */
  selectedPetId: PetId | null;
  /** Pets the companion picker is allowed to summon. */
  unlockedPets: PetId[];

  // ── Live (transient) ────────────────────────────────────────────────────────
  /** Whether the companion picker panel is open. */
  companionOpen: boolean;

  // ── Actions ─────────────────────────────────────────────────────────────────
  setPet: (id: PetId | null) => void;
  setCompanionOpen: (v: boolean) => void;
  toggleCompanion: () => void;
}

export const usePetStore = create<PetState>()(
  persist(
    (set) => ({
      selectedPetId: null,
      unlockedPets: [...PET_IDS],

      companionOpen: false,

      setPet: (id) => set(() => ({ selectedPetId: id })),
      setCompanionOpen: (v) => set(() => ({ companionOpen: v })),
      toggleCompanion: () => set((s) => ({ companionOpen: !s.companionOpen })),
    }),
    {
      name: "grudge-world-pet",
      storage: createJSONStorage(() => localStorage),
      // Only the durable slice persists; the picker-open flag is runtime-only.
      partialize: (s) => ({
        selectedPetId: s.selectedPetId,
        unlockedPets: s.unlockedPets,
      }),
      // Newly shipped pets must appear for players who already persisted an older
      // companion roster — union the stored unlocks with the current catalog.
      version: 1,
      migrate: (persisted, _version) => {
        const p = (persisted ?? {}) as Partial<PetState>;
        const stored = Array.isArray(p.unlockedPets) ? p.unlockedPets : [];
        const valid = stored.filter((f) => (PET_IDS as string[]).includes(f));
        // Drop a stale/unknown selection so PetLayer never dereferences a
        // catalog entry that no longer exists.
        const sel =
          p.selectedPetId && (PET_IDS as string[]).includes(p.selectedPetId)
            ? p.selectedPetId
            : null;
        return {
          ...p,
          selectedPetId: sel,
          unlockedPets: [...new Set<PetId>([...valid, ...PET_IDS])],
        } as PetState;
      },
    },
  ),
);
