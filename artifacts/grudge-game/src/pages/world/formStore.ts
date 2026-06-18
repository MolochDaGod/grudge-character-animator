import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  DEFAULT_FORM_SLOTS,
  FORM_IDS,
  type FormId,
} from "./forms";

/* ============================================================================
 * Worge animal-form shapeshifting state for the 3D world (/game/world).
 *
 * Ported from the character-viewer lab (useCharacterStore form section). The
 * durable slice (slot assignment + unlocked forms) persists like the lab's
 * cv:formSlots / cv:unlockedForms; the live slice (currentFormId, ability
 * trigger nonce, armour stacks, grimoire open) is transient runtime state.
 *
 * Drives the live world character: when `currentFormId` is set the humanoid is
 * hidden and AnimalFormLayer mounts the animal GLB in its place; reverting to
 * null restores the humanoid. Abilities are a one-shot trigger consumed by
 * AnimalFormLayer (bump nonce + record the pressed slot key).
 *
 * NOTE on keybinds: the lab uses Shift+1/2/3 (transform) and plain 1-5
 * (ability), but in /world Digit1-5 are reserved for skill slots and Shift is
 * sprint. Forms are therefore driven from the HUD grimoire panel (click), not
 * global hotkeys — see FormHud. `key` on a FormAbility is just an ability-bar
 * slot label, never a global keybind.
 * ========================================================================== */

export interface FormState {
  // ── Durable (persisted) ─────────────────────────────────────────────────────
  /** Slots 1/2/3 → form, mirrored from the grimoire. */
  formSlots: Record<1 | 2 | 3, FormId>;
  /** Forms the grimoire is allowed to slot. */
  unlockedForms: FormId[];

  // ── Live (transient) ────────────────────────────────────────────────────────
  /** null = humanoid; otherwise the active animal form. */
  currentFormId: FormId | null;
  /** Monotonic trigger bumped each time an ability is fired. */
  formAbilityNonce: number;
  /** The ability slot key (1..5) that was last fired. */
  formAbilityKey: number | null;
  /** Bear Iron Hide stacks (0..5). */
  armorStacks: number;
  /** Whether the grimoire HUD panel is open. */
  grimoireOpen: boolean;

  // ── Actions ─────────────────────────────────────────────────────────────────
  setForm: (id: FormId | null) => void;
  /** Toggle: transform into the slot's form, or revert if already in it. */
  activateFormSlot: (slot: 1 | 2 | 3) => void;
  assignFormSlot: (slot: 1 | 2 | 3, id: FormId) => void;
  fireFormAbility: (key: number) => void;
  setGrimoireOpen: (v: boolean) => void;
  toggleGrimoire: () => void;
}

export const useFormStore = create<FormState>()(
  persist(
    (set, get) => ({
      formSlots: { ...DEFAULT_FORM_SLOTS },
      unlockedForms: [...FORM_IDS],

      currentFormId: null,
      formAbilityNonce: 0,
      formAbilityKey: null,
      armorStacks: 0,
      grimoireOpen: false,

      setForm: (id) =>
        set(() => ({
          currentFormId: id,
          // Leaving / entering a body always clears the bear's armour stacks.
          armorStacks: 0,
          formAbilityNonce: 0,
          formAbilityKey: null,
        })),

      activateFormSlot: (slot) => {
        const { formSlots, currentFormId } = get();
        const target = formSlots[slot];
        // Pressing the active slot again reverts to the humanoid.
        get().setForm(currentFormId === target ? null : target);
      },

      assignFormSlot: (slot, id) =>
        set((s) => ({ formSlots: { ...s.formSlots, [slot]: id } })),

      fireFormAbility: (key) =>
        set((s) => {
          if (!s.currentFormId) return s;
          // Bear Iron Hide (slot 3) stacks armour up to 5.
          const armorStacks =
            s.currentFormId === "bear" && key === 3
              ? Math.min(5, s.armorStacks + 1)
              : s.armorStacks;
          return {
            formAbilityNonce: s.formAbilityNonce + 1,
            formAbilityKey: key,
            armorStacks,
          };
        }),

      setGrimoireOpen: (v) => set(() => ({ grimoireOpen: v })),
      toggleGrimoire: () => set((s) => ({ grimoireOpen: !s.grimoireOpen })),
    }),
    {
      name: "grudge-world-forms",
      storage: createJSONStorage(() => localStorage),
      // Only the durable slice persists; live form/ability state is runtime-only.
      partialize: (s) => ({
        formSlots: s.formSlots,
        unlockedForms: s.unlockedForms,
      }),
      // Newly shipped forms must appear for players who already persisted the old
      // 3-form grimoire — union the stored unlocks with the current catalog.
      version: 1,
      migrate: (persisted, _version) => {
        const p = (persisted ?? {}) as Partial<FormState>;
        const stored = Array.isArray(p.unlockedForms) ? p.unlockedForms : [];
        const valid = stored.filter((f) => (FORM_IDS as string[]).includes(f));
        return {
          ...p,
          unlockedForms: [...new Set<FormId>([...valid, ...FORM_IDS])],
        } as FormState;
      },
    },
  ),
);
