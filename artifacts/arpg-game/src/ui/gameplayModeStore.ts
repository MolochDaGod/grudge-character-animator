import {
  createGameplayModeStore,
  type GameplayMode,
} from "@workspace/game-content";

const store = createGameplayModeStore("combat");

export function getGameplayMode(): GameplayMode {
  return store.get();
}

export function setGameplayMode(mode: GameplayMode) {
  return store.set(mode);
}

export function cycleGameplayModeLocal(): GameplayMode {
  return store.cycle();
}

export function subscribeGameplayMode(fn: (mode: GameplayMode) => void): () => void {
  return store.subscribe(fn);
}
