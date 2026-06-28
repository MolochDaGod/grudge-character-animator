import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

/** Dev/testing vitals for /world HUD (not combat-authoritative yet). */
export interface WorldDevVitalsState {
  hp: number;
  mana: number;
  setHp: (v: number) => void;
  setMana: (v: number) => void;
  spendMana: (amount: number) => boolean;
  spendStamina: (amount: number) => boolean;
}

export const useWorldDevVitals = create<WorldDevVitalsState>()(
  persist(
    (set, get) => ({
      hp: 1,
      mana: 0.62,
      setHp: (v) => set({ hp: Math.max(0, Math.min(1, v)) }),
      setMana: (v) => set({ mana: Math.max(0, Math.min(1, v)) }),
      spendMana: (amount) => {
        const cur = get().mana;
        const cost = amount / 100;
        if (cur < cost) return false;
        set({ mana: cur - cost });
        return true;
      },
      spendStamina: (amount) => {
        const cur = get().hp;
        const cost = amount / 200;
        if (cur < cost) return false;
        set({ hp: cur - cost });
        return true;
      },
    }),
    {
      name: "grudge:world:dev-vitals",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ hp: s.hp, mana: s.mana }),
    },
  ),
);