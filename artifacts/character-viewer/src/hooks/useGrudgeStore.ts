// GRUDGE front-door state: the chosen race, class, per-class skill picks, the
// 160-point attribute allocation, and a stable "grudge id" stamped when the
// build is handed off into the 3D viewer. Persisted to localStorage so a build
// survives reloads and the viewer can re-read it after navigation.
import { create } from "zustand";
import type { ClassId, ClassPicks, GrudgeRaceId } from "../types/grudgeClasses";
import { type AttributePoints, emptyAttributePoints } from "../types/grudgeStats";

const KEY = "grudge:selector:v1";

export interface GrudgeSnapshot {
  raceId: GrudgeRaceId | null;
  classId: ClassId | null;
  picks: Record<string, ClassPicks>; // classId -> tier picks
  attributePoints: AttributePoints;
  grudgeId: string | null;
  /** Slug of the prefab Warlord last loaded from the roster (null = custom build). */
  activePrefabId: string | null;
}

interface PersistShape extends GrudgeSnapshot {}

function load(): PersistShape | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PersistShape) : null;
  } catch {
    return null;
  }
}

function persist(s: GrudgeSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable — keep in-memory only */
  }
}

// A short, human-readable, stable id: GRDG-<race><class>-<base36 time>-<rand>
export function makeGrudgeId(raceId: GrudgeRaceId, classId: ClassId): string {
  const r = raceId.slice(0, 3).toUpperCase();
  const c = classId.slice(0, 3).toUpperCase();
  const t = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `GRDG-${r}${c}-${t}${rand}`;
}

interface GrudgeStore extends GrudgeSnapshot {
  setRace: (raceId: GrudgeRaceId) => void;
  setClass: (classId: ClassId) => void;
  togglePick: (classId: ClassId, tierLvl: number, skillName: string, maxPicks: number) => void;
  setClassPicks: (classId: ClassId, picks: ClassPicks) => void;
  setAttributePoints: (points: AttributePoints) => void;
  resetAttributePoints: () => void;
  stampGrudgeId: (id: string) => void;
  setActivePrefab: (id: string | null) => void;
  picksFor: (classId: ClassId) => ClassPicks;
  resetAll: () => void;
}

const initial = load();

function save(snap: GrudgeSnapshot) {
  persist(snap);
  return snap;
}

export const useGrudgeStore = create<GrudgeStore>((set, get) => ({
  raceId: initial?.raceId ?? null,
  classId: initial?.classId ?? null,
  picks: initial?.picks ?? {},
  attributePoints: initial?.attributePoints ?? emptyAttributePoints(),
  grudgeId: initial?.grudgeId ?? null,
  activePrefabId: initial?.activePrefabId ?? null,

  setRace: (raceId) =>
    set((s) => save({ ...snapshot(s), raceId })),

  setClass: (classId) =>
    set((s) => save({ ...snapshot(s), classId })),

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
      const picks = { ...s.picks, [classId]: { ...classPicks, [tierLvl]: next } };
      return save({ ...snapshot(s), picks });
    }),

  setClassPicks: (classId, classPicks) =>
    set((s) => save({ ...snapshot(s), picks: { ...s.picks, [classId]: classPicks } })),

  setAttributePoints: (attributePoints) =>
    set((s) => save({ ...snapshot(s), attributePoints })),

  resetAttributePoints: () =>
    set((s) => save({ ...snapshot(s), attributePoints: emptyAttributePoints() })),

  stampGrudgeId: (grudgeId) =>
    set((s) => save({ ...snapshot(s), grudgeId })),

  setActivePrefab: (activePrefabId) =>
    set((s) => save({ ...snapshot(s), activePrefabId })),

  picksFor: (classId) => get().picks[classId] ?? {},

  resetAll: () =>
    set(() =>
      save({ raceId: null, classId: null, picks: {}, attributePoints: emptyAttributePoints(), grudgeId: null, activePrefabId: null }),
    ),
}));

function snapshot(s: GrudgeStore): GrudgeSnapshot {
  return {
    raceId: s.raceId,
    classId: s.classId,
    picks: s.picks,
    attributePoints: s.attributePoints,
    grudgeId: s.grudgeId,
    activePrefabId: s.activePrefabId,
  };
}
