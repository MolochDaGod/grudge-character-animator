import type { RoomPresetId } from "./roomPresets";

export type LabMode = "range" | "danger";

const STORAGE_KEY = "arpg-danger-room:v1";

export interface DangerRoomState {
  mode: LabMode;
  presetId: RoomPresetId;
  musicEnabled: boolean;
  musicVolume: number;
}

const DEFAULT: DangerRoomState = {
  mode: "range",
  presetId: "holo",
  musicEnabled: true,
  musicVolume: 0.65,
};

function load(): DangerRoomState {
  if (typeof localStorage === "undefined") return { ...DEFAULT };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT };
    return { ...DEFAULT, ...(JSON.parse(raw) as Partial<DangerRoomState>) };
  } catch {
    return { ...DEFAULT };
  }
}

let state: DangerRoomState = load();
const listeners = new Set<() => void>();

function emit(): void {
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* quota */
    }
  }
  for (const l of listeners) l();
}

export function subscribeDangerRoom(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getDangerRoomState(): DangerRoomState {
  return state;
}

export function setLabMode(mode: LabMode): void {
  state = { ...state, mode };
  emit();
}

export function setRoomPreset(id: RoomPresetId): void {
  state = { ...state, presetId: id };
  emit();
}

export function setMusicEnabled(on: boolean): void {
  state = { ...state, musicEnabled: on };
  emit();
}

export function setMusicVolume(v: number): void {
  state = { ...state, musicVolume: Math.max(0, Math.min(1, v)) };
  emit();
}

export function toggleLabMode(): void {
  setLabMode(state.mode === "range" ? "danger" : "range");
}