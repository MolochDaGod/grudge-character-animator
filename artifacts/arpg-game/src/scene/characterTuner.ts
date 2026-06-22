// ── Character-vs-circle position tuner ───────────────────────────────────────
//
// Where the body sits relative to its ground ring is only verifiable on a real
// GPU, which the sandbox lacks. So instead of hard-coding magic numbers we ship a
// live, persisted offset the user nudges until the character is centered on its
// marker. The offset is applied in the rig's LOCAL frame (it rotates with facing)
// on top of the loader's auto-centering. Plain external store, read synchronously
// by the frame loop (mirrors weaponState.ts).

export interface CharacterTunerState {
  /** Local-space offset (x, y, z) added to the auto-centered model, in metres. */
  offset: [number, number, number];
}

const STORAGE_KEY = "arpg-character-tuner:v1";

function initialState(): CharacterTunerState {
  const base: CharacterTunerState = { offset: [0, 0, 0] };
  if (typeof localStorage === "undefined") return base;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const saved = JSON.parse(raw) as Partial<CharacterTunerState>;
    const o = saved.offset;
    if (
      Array.isArray(o) &&
      o.length === 3 &&
      o.every((n) => typeof n === "number" && Number.isFinite(n))
    ) {
      return { offset: [o[0], o[1], o[2]] };
    }
    return base;
  } catch {
    return base;
  }
}

let state: CharacterTunerState = initialState();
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

export function getCharacterState(): CharacterTunerState {
  return state;
}

export function subscribeCharacterState(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setCharacterOffset(offset: [number, number, number]): void {
  state = { offset: [offset[0], offset[1], offset[2]] };
  emit();
}

export function resetCharacterOffset(): void {
  state = { offset: [0, 0, 0] };
  emit();
}
