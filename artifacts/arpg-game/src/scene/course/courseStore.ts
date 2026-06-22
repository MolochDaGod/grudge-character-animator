// ── Course store (external store, persisted) ─────────────────────────────────
//
// Single source of truth for the obstacle-course transform, the hand-placed
// interaction volumes, and the debug-overlay toggles. Persisted to localStorage
// (mirrors characterState/weaponState) so the user's tuning survives reloads —
// essential because volume placement against the generic building geometry can
// only be done by eye in a real GPU browser, not here.
//
// The derived navmesh grid is RUNTIME-only (rebuilt from the live collision
// world whenever the transform changes) and is intentionally excluded from
// persistence.

import type { InteractionVolume, VolumeKind } from "./traversalMath";
import type { NavGrid } from "./navmesh";
import {
  CourseTransform,
  DEFAULT_COURSE_TRANSFORM,
  DEFAULT_VOLUMES,
  nextVolumeId,
} from "./volumes";

const STORAGE_KEY = "arpg-course:v1";

export interface CourseDebug {
  showVolumes: boolean;
  showNavmesh: boolean;
  showCollision: boolean;
}

export interface CourseState {
  transform: CourseTransform;
  volumes: InteractionVolume[];
  debug: CourseDebug;
  selectedId: string | null;
  /** Runtime only — not persisted. */
  navGrid: NavGrid | null;
}

interface PersistShape {
  transform: CourseTransform;
  volumes: InteractionVolume[];
  debug: CourseDebug;
}

const DEFAULT_DEBUG: CourseDebug = {
  showVolumes: true,
  showNavmesh: false,
  showCollision: false,
};

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function initialState(): CourseState {
  const base: CourseState = {
    transform: clone(DEFAULT_COURSE_TRANSFORM),
    volumes: clone(DEFAULT_VOLUMES),
    debug: clone(DEFAULT_DEBUG),
    selectedId: null,
    navGrid: null,
  };
  if (typeof localStorage === "undefined") return base;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<PersistShape>;
    if (saved.transform) base.transform = { ...base.transform, ...saved.transform };
    if (Array.isArray(saved.volumes) && saved.volumes.length > 0) {
      base.volumes = saved.volumes;
    }
    if (saved.debug) base.debug = { ...base.debug, ...saved.debug };
  } catch {
    /* keep defaults */
  }
  return base;
}

let state: CourseState = initialState();
const listeners = new Set<() => void>();

function persist(): void {
  if (typeof localStorage === "undefined") return;
  try {
    const out: PersistShape = {
      transform: state.transform,
      volumes: state.volumes,
      debug: state.debug,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(out));
  } catch {
    /* ignore quota errors */
  }
}

function emit(): void {
  for (const fn of listeners) fn();
}

function commit(next: CourseState, save = true): void {
  state = next;
  if (save) persist();
  emit();
}

export function subscribeCourseState(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getCourseState(): CourseState {
  return state;
}

// ── Mutations ────────────────────────────────────────────────────────────────

export function setTransform(patch: Partial<CourseTransform>): void {
  commit({ ...state, transform: { ...state.transform, ...patch } });
}

export function setDebug(patch: Partial<CourseDebug>): void {
  commit({ ...state, debug: { ...state.debug, ...patch } });
}

export function selectVolume(id: string | null): void {
  commit({ ...state, selectedId: id }, false);
}

export function addVolume(kind: VolumeKind): string {
  const id = nextVolumeId(kind);
  const v: InteractionVolume = {
    id,
    kind,
    pos: [0, 0.6, 0],
    size: kind === "monkeybars" ? [1.4, 0.5, 4] : [1.5, 1, 1.2],
    yawDeg: 0,
  };
  commit({ ...state, volumes: [...state.volumes, v], selectedId: id });
  return id;
}

export function updateVolume(id: string, patch: Partial<InteractionVolume>): void {
  commit({
    ...state,
    volumes: state.volumes.map((v) => (v.id === id ? { ...v, ...patch } : v)),
  });
}

export function removeVolume(id: string): void {
  commit({
    ...state,
    volumes: state.volumes.filter((v) => v.id !== id),
    selectedId: state.selectedId === id ? null : state.selectedId,
  });
}

export function resetVolumes(): void {
  commit({ ...state, volumes: clone(DEFAULT_VOLUMES), selectedId: null });
}

export function resetTransform(): void {
  commit({ ...state, transform: clone(DEFAULT_COURSE_TRANSFORM) });
}

/** Runtime navmesh update — not persisted. */
export function setNavGrid(grid: NavGrid | null): void {
  commit({ ...state, navGrid: grid }, false);
}

/** Direct read for the per-frame controller (avoids React snapshot churn). */
export function getVolumes(): InteractionVolume[] {
  return state.volumes;
}
