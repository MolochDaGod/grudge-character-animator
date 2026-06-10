// Character base store — client data layer (Task #1 / T006).
//
// Layers the durable backend (api-server → Postgres) on top of the static
// read-only baseline shipped in @workspace/game-content + @workspace/character-kit:
//   • roster  (24 Warlords)      → API `GET /roster`,  fallback PREFABS
//   • presets (gear/class)       → API `GET /presets`, fallback RACE_GEAR_PRESETS
//   • player saves (read/write)  → API `GET/PUT/DELETE /saves/:id`, localStorage cache
//
// Everything degrades gracefully: if the backend is unreachable the UI still
// renders the committed baseline (read-only) and saves persist locally so a
// signed-out / offline player never loses their build.

import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListRoster,
  useListPresets,
  useGetSave,
  useUpsertSave,
  useDeleteSave,
  getGetSaveQueryKey,
  type RosterHero,
  type GearPresetEntry,
  type PlayerSave,
  type PlayerSaveInput,
} from "@workspace/api-client-react";
import { PREFABS, prefabGrudgeId } from "@workspace/game-content";
import { RACE_GEAR_PRESETS } from "@workspace/character-kit/gear";
import type { RaceId } from "@workspace/character-kit";

export type BaseStoreSource = "backend" | "baseline";

// ── Baseline projections (match the api-server seed shape exactly) ───────────
const ROSTER_BASELINE: RosterHero[] = PREFABS.map((p) => ({
  id: p.id,
  grudgeId: prefabGrudgeId(p),
  name: p.name,
  raceId: p.raceId,
  classId: p.classId,
  faction: p.faction,
  data: p as unknown as RosterHero["data"],
}));

const PRESETS_BASELINE: GearPresetEntry[] = Object.entries(RACE_GEAR_PRESETS).flatMap(
  ([raceId, presets]) =>
    presets.map((preset) => ({
      raceId,
      presetId: preset.id,
      data: preset as unknown as GearPresetEntry["data"],
    })),
);

// ── Roster (read-only baseline, durable override) ────────────────────────────
export function useRoster(): {
  heroes: RosterHero[];
  source: BaseStoreSource;
  isLoading: boolean;
} {
  const q = useListRoster();
  const heroes = q.data && q.data.length > 0 ? q.data : ROSTER_BASELINE;
  return {
    heroes,
    source: q.data && q.data.length > 0 ? "backend" : "baseline",
    isLoading: q.isLoading,
  };
}

// ── Gear/class presets (read-only baseline, durable override) ────────────────
export function usePresets(raceId?: RaceId): {
  presets: GearPresetEntry[];
  source: BaseStoreSource;
  isLoading: boolean;
} {
  const q = useListPresets(raceId ? { raceId } : undefined);
  const fromApi = q.data && q.data.length > 0;
  const presets = fromApi
    ? q.data
    : raceId
      ? PRESETS_BASELINE.filter((p) => p.raceId === raceId)
      : PRESETS_BASELINE;
  return {
    presets,
    source: fromApi ? "backend" : "baseline",
    isLoading: q.isLoading,
  };
}

// ── Per-player saves (read/write, local fallback) ────────────────────────────
const saveCacheKey = (saveId: string) => `grudge:char-save:${saveId}`;

function readLocalSave(saveId: string): PlayerSave | null {
  try {
    const raw = localStorage.getItem(saveCacheKey(saveId));
    return raw ? (JSON.parse(raw) as PlayerSave) : null;
  } catch {
    return null;
  }
}

function writeLocalSave(save: PlayerSave): void {
  try {
    localStorage.setItem(saveCacheKey(save.saveId), JSON.stringify(save));
  } catch {
    /* quota / disabled storage — ignore, backend is still the durable copy */
  }
}

function clearLocalSave(saveId: string): void {
  try {
    localStorage.removeItem(saveCacheKey(saveId));
  } catch {
    /* ignore */
  }
}

export interface PlayerSaveController {
  save: PlayerSave | null;
  source: BaseStoreSource;
  isLoading: boolean;
  /** Persist to backend; mirrors to localStorage; falls back to local on error. */
  persist: (input: PlayerSaveInput) => Promise<PlayerSave>;
  remove: () => Promise<void>;
  isSaving: boolean;
}

/**
 * Read/write a single player save. Reads from the backend, then falls back to a
 * local cache when the backend is unavailable or the save doesn't exist yet.
 */
export function usePlayerSave(saveId: string): PlayerSaveController {
  const qc = useQueryClient();
  const q = useGetSave(saveId, {
    query: { retry: false, queryKey: getGetSaveQueryKey(saveId) },
  });
  const upsert = useUpsertSave();
  const del = useDeleteSave();

  // Local fallback is React state (not a one-shot memo) so offline save/clear
  // reflects in the UI immediately without waiting for a remount.
  const [local, setLocal] = useState<PlayerSave | null>(() => readLocalSave(saveId));
  useEffect(() => setLocal(readLocalSave(saveId)), [saveId]);
  const backendSave = q.data ?? null;
  const save = backendSave ?? local;
  const source: BaseStoreSource = backendSave ? "backend" : "baseline";

  const persist = async (input: PlayerSaveInput): Promise<PlayerSave> => {
    const now = new Date().toISOString();
    // Optimistic local copy so the player never loses work if the network fails.
    const optimistic: PlayerSave = {
      saveId,
      name: input.name,
      grudgeId: save?.grudgeId ?? saveId,
      spec: input.spec,
      progress: input.progress ?? {},
      createdAt: save?.createdAt ?? now,
      updatedAt: now,
    };
    writeLocalSave(optimistic);
    setLocal(optimistic);
    try {
      const result = await upsert.mutateAsync({ saveId, data: input });
      writeLocalSave(result);
      setLocal(result);
      void qc.invalidateQueries({ queryKey: getGetSaveQueryKey(saveId) });
      void qc.invalidateQueries({ queryKey: ["/api/saves"] });
      return result;
    } catch {
      // Backend unreachable — keep the local optimistic copy as the source.
      return optimistic;
    }
  };

  const remove = async (): Promise<void> => {
    clearLocalSave(saveId);
    setLocal(null);
    try {
      await del.mutateAsync({ saveId });
      void qc.invalidateQueries({ queryKey: getGetSaveQueryKey(saveId) });
      void qc.invalidateQueries({ queryKey: ["/api/saves"] });
    } catch {
      /* already cleared locally */
    }
  };

  return {
    save,
    source,
    isLoading: q.isLoading,
    persist,
    remove,
    isSaving: upsert.isPending,
  };
}
