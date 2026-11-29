// ── Selectable character store ───────────────────────────────────────────────
//
// Persists which playable model is active (the Heavy or a WW2 soldier colour
// skin). Plain external store (useSyncExternalStore) mirroring weaponState — the
// scene reads the latest snapshot and remounts the rig on change.

import {
  GAME_CHARACTERS,
  GAME_CHARACTERS_BY_ID,
  isRaceCharacterId,
  type PresetId,
} from "@workspace/character-kit";
import { setEnabled } from "./weaponState";

const STORAGE_KEY = "arpg-character:v2";

export interface CharacterState {
  characterId: string;
  /** Toon RTS class (kit weapons + anim pack). Ignored for Heavy/soldiers. */
  presetId: PresetId;
}

function fallbackId(): string {
  return GAME_CHARACTERS[0]?.id ?? "heavy";
}

const PRESETS: PresetId[] = ["mage", "warrior", "ranger", "worge", "unarmed"];

function initialState(): CharacterState {
  const fallback = fallbackId();
  if (typeof localStorage === "undefined") {
    return { characterId: fallback, presetId: "mage" };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { characterId: fallback, presetId: "mage" };
    const saved = JSON.parse(raw) as Partial<CharacterState>;
    const preset =
      saved.presetId && PRESETS.includes(saved.presetId as PresetId)
        ? (saved.presetId as PresetId)
        : "mage";
    return {
      characterId:
        saved.characterId && GAME_CHARACTERS_BY_ID[saved.characterId]
          ? saved.characterId
          : fallback,
      presetId: preset,
    };
  } catch {
    return { characterId: fallback, presetId: "mage" };
  }
}

let state: CharacterState = initialState();
const listeners = new Set<() => void>();

function emit(): void {
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full / unavailable — keep running with in-memory state */
    }
  }
  for (const l of listeners) l();
}

export function getCharacterState(): CharacterState {
  return state;
}

export function subscribeCharacterState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setCharacterId(characterId: string): void {
  if (!GAME_CHARACTERS_BY_ID[characterId]) return;
  state = { ...state, characterId };
  if (isRaceCharacterId(characterId)) setEnabled(false);
  emit();
}

export function setPresetId(presetId: PresetId): void {
  if (!PRESETS.includes(presetId)) return;
  state = { ...state, presetId };
  emit();
}

export function isToonKitActive(): boolean {
  return isRaceCharacterId(state.characterId);
}
