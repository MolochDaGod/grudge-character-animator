import { useCallback, useEffect, useState } from "react";

/**
 * localStorage-backed state. Used by the Main Panel tabs (crafting / quests /
 * upgrades) so allocations and progress survive reloads without a backend.
 * Keys are namespaced under `grudge-panel:` to avoid collisions.
 */
export function usePersisted<T>(key: string, initial: T): [T, (next: T | ((prev: T) => T)) => void] {
  const storageKey = `grudge-panel:${key}`;
  const [value, setValue] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw != null ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* ignore quota / serialization errors */
    }
  }, [storageKey, value]);

  const set = useCallback((next: T | ((prev: T) => T)) => {
    setValue((prev) => (typeof next === "function" ? (next as (p: T) => T)(prev) : next));
  }, []);

  return [value, set];
}

/** Deterministic 32-bit FNV-1a hash → unsigned int. Stable across reloads. */
export function hashStr(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Deterministically pick `count` ids from a list, seeded by `seed`. Same seed +
 * list always yields the same set — used to decide which "pick-N" tier skills an
 * entity has chosen, replacing Math.random().
 */
export function pickDeterministic(seed: string, ids: string[], count: number): Set<string> {
  const ranked = [...ids].sort((a, b) => hashStr(seed + "|" + a) - hashStr(seed + "|" + b));
  return new Set(ranked.slice(0, Math.max(0, count)));
}
