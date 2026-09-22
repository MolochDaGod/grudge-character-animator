// GRUDGE front-door state: the chosen race, class (or the non-combat
// Unarmed/Harvest gathering loadout), per-class skill picks, the 160-point
// attribute allocation, and a stable "grudge id" stamped when the build is
// handed off into the 3D viewer.
//
// Persistence uses zustand's `persist` + `createJSONStorage` middleware so a
// build survives reloads and the viewer can re-read it after navigation. The
// storage key (`grudge:selector:v1`) is unchanged, and a custom StateStorage
// wrapper transparently upgrades pre-middleware saves (which stored the bare
// snapshot object, not the `{ state, version }` envelope persist expects) so
// existing localStorage builds are preserved.
import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import {
  CLASS_DEFAULT_WEAPON,
  makeEntitySpec,
  specGrudgeId,
  type EntityRaceId,
} from "@workspace/game-content";
import type { ClassId, ClassPicks, GrudgeRaceId } from "../types/grudgeClasses";
import { type AttributePoints, emptyAttributePoints } from "../types/grudgeStats";

const KEY = "grudge:selector:v1";
const VERSION = 1;

export interface GrudgeSnapshot {
  raceId: GrudgeRaceId | null;
  classId: ClassId | null;
  /**
   * When true, the build targets the non-combat Unarmed / Harvest gathering
   * loadout instead of a combat class: no skill tree, the "unarmed" gear preset.
   * Selecting a class clears this; entering harvest clears the class selection.
   */
  harvestMode: boolean;
  picks: Record<string, ClassPicks>; // classId -> tier picks
  attributePoints: AttributePoints;
  grudgeId: string | null;
  /** Display name for create (Enter Name — Undead-style forge UI). */
  heroName: string;
  /** Slug of the prefab Warlord last loaded from the roster (null = custom build). */
  activePrefabId: string | null;
  /** Character sex: "female" for female body GLB, default/omit for male */
  sex: "male" | "female" | null;
}

/** Deterministic GRDG id from race + class + default weapon (EntitySpec canonical form). */
export function makeGrudgeId(raceId: GrudgeRaceId, classId: ClassId, level = 20): string {
  return specGrudgeId(
    makeEntitySpec({
      race: raceId as EntityRaceId,
      class: classId,
      level,
      weapon: CLASS_DEFAULT_WEAPON[classId],
    }),
  );
}

interface GrudgeStore extends GrudgeSnapshot {
  setRace: (raceId: GrudgeRaceId) => void;
  setClass: (classId: ClassId) => void;
  setHarvestMode: (on: boolean) => void;
  togglePick: (classId: ClassId, tierLvl: number, skillName: string, maxPicks: number) => void;
  setClassPicks: (classId: ClassId, picks: ClassPicks) => void;
  setAttributePoints: (points: AttributePoints) => void;
  resetAttributePoints: () => void;
  stampGrudgeId: (id: string) => void;
  setHeroName: (name: string) => void;
  setActivePrefab: (id: string | null) => void;
  setSex: (sex: "male" | "female" | null) => void;
  picksFor: (classId: ClassId) => ClassPicks;
  resetAll: () => void;
}

const initialSnapshot: GrudgeSnapshot = {
  raceId: null,
  classId: null,
  harvestMode: false,
  picks: {},
  attributePoints: emptyAttributePoints(),
  grudgeId: null,
  heroName: "",
  activePrefabId: null,
  sex: null,
};

// StateStorage wrapper: normalizes legacy bare-snapshot saves into the
// `{ state, version }` envelope so persist's migration path runs against them.
const migratingStorage: StateStorage = {
  getItem: (name) => {
    if (typeof window === "undefined") return null;
    const str = window.localStorage.getItem(name);
    if (!str) return null;
    try {
      const parsed = JSON.parse(str);
      if (parsed && typeof parsed === "object" && "state" in parsed) {
        return str; // already the persist envelope
      }
      // Legacy format: the bare GrudgeSnapshot. Wrap it as version 0 so the
      // `migrate` hook can backfill new fields (e.g. harvestMode).
      return JSON.stringify({ state: parsed, version: 0 });
    } catch {
      return null;
    }
  },
  setItem: (name, value) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      /* storage unavailable — keep in-memory only */
    }
  },
  removeItem: (name) => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* ignore */
    }
  },
};

export const useGrudgeStore = create<GrudgeStore>()(
  persist(
    (set, get) => ({
      ...initialSnapshot,

      setRace: (raceId) => set({ raceId }),

      setClass: (classId) => set({ classId, harvestMode: false }),

      setHarvestMode: (on) =>
        set(on ? { harvestMode: true, classId: null } : { harvestMode: false }),

      togglePick: (classId, tierLvl, skillName, maxPicks) =>
        set((s) => {
          const classPicks: ClassPicks = { ...(s.picks[classId] ?? {}) };
          const current = classPicks[tierLvl] ?? [];
          let next: string[];
          if (current.includes(skillName)) {
            next = current.filter((n) => n !== skillName);
          } else if (maxPicks <= 1) {
            next = [skillName];
          } else if (current.length >= maxPicks) {
            // replace the oldest pick to honor the cap
            next = [...current.slice(1), skillName];
          } else {
            next = [...current, skillName];
          }
          return { picks: { ...s.picks, [classId]: { ...classPicks, [tierLvl]: next } } };
        }),

      setClassPicks: (classId, classPicks) =>
        set((s) => ({ picks: { ...s.picks, [classId]: classPicks } })),

      setAttributePoints: (attributePoints) => set({ attributePoints }),

      resetAttributePoints: () => set({ attributePoints: emptyAttributePoints() }),

      stampGrudgeId: (grudgeId) => set({ grudgeId }),

      setHeroName: (heroName) => set({ heroName: heroName.slice(0, 24) }),

      setActivePrefab: (activePrefabId) => set({ activePrefabId }),

      setSex: (sex) => set({ sex }),

      picksFor: (classId) => get().picks[classId] ?? {},

      resetAll: () => set({ ...initialSnapshot }),
    }),
    {
      name: KEY,
      version: VERSION,
      storage: createJSONStorage(() => migratingStorage),
      // Persist only the snapshot fields, never the action functions.
      partialize: (s): GrudgeSnapshot => ({
        raceId: s.raceId,
        classId: s.classId,
        harvestMode: s.harvestMode,
        picks: s.picks,
        attributePoints: s.attributePoints,
        grudgeId: s.grudgeId,
        heroName: s.heroName,
        activePrefabId: s.activePrefabId,
        sex: s.sex,
      }),
      migrate: (persisted) => {
        const s = (persisted ?? {}) as Partial<GrudgeSnapshot>;
        return {
          ...initialSnapshot,
          ...s,
          // Backfill fields added after the first persisted version.
          harvestMode: s.harvestMode ?? false,
          attributePoints: s.attributePoints ?? emptyAttributePoints(),
          picks: s.picks ?? {},
          heroName: s.heroName ?? "",
          sex: s.sex ?? null,
        };
      },
    },
  ),
);
