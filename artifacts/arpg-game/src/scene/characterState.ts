// ── Selectable character store ───────────────────────────────────────────────
//
// Persists which playable model is active (the Heavy or a WW2 soldier colour
// skin). Plain external store (useSyncExternalStore) mirroring weaponState — the
// scene reads the latest snapshot and remounts the rig on change.

import { GAME_CHARACTERS, GAME_CHARACTERS_BY_ID } from "@workspace/character-kit";

const STORAGE_KEY = "arpg-character:v1";

export interface CharacterState {
  characterId: string;
}

function fallbackId(): string {
  return GAME_CHARACTERS[0]?.id ?? "heavy";
}

function initialState(): CharacterState {
  const fallback = fallbackId();
  if (typeof localStorage === "undefined") return { characterId: fallback };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { characterId: fallback };
    const saved = JSON.parse(raw) as Partial<CharacterState>;
    return {
      characterId:
        saved.characterId && GAME_CHARACTERS_BY_ID[saved.characterId]
          ? saved.characterId
          : fallback,
    };
  } catch {
    return { characterId: fallback };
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
  state = { characterId };
  emit();
}
