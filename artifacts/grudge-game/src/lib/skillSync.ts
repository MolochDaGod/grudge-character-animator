// Durable skill layer — client data layer (Task #12 / T003).
//
// Mirrors characterBase.ts: layers the durable backend (api-server → Postgres)
// over localStorage so AI-applied customisation survives reloads and roams with
// the player's GRUDGE ID, while degrading gracefully when the backend is down.
//
//   • skill bindings   (slot → baked clip + blend)  → /api/skills/:id/bindings
//   • skill VFX over.   (skillId → vfx config jsonb) → /api/skills/:id/vfx
//
// Reads hydrate from the API (falling back to the local cache); writes go to the
// API and mirror to localStorage, keeping the local copy as the source when the
// network fails so the player never loses an applied change.

import { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListSkillBindings,
  useUpsertSkillBinding,
  useDeleteSkillBinding,
  useListSkillVfx,
  useUpsertSkillVfx,
  useDeleteSkillVfx,
  getListSkillBindingsQueryKey,
  getListSkillVfxQueryKey,
  type SkillBinding,
  type SkillVfxOverride,
} from "@workspace/api-client-react";

// ── localStorage mirror ───────────────────────────────────────────────────────

const bindingsKey = (grudgeId: string) => `grudge:skill-bindings:${grudgeId}`;
const vfxKey = (grudgeId: string) => `grudge:skill-vfx:${grudgeId}`;

function readLocal<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T[]) : [];
  } catch {
    return [];
  }
}

function writeLocal<T>(key: string, rows: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(rows));
  } catch {
    /* quota / disabled — backend remains the durable copy */
  }
}

function upsertRow<T>(rows: T[], row: T, match: (r: T) => boolean): T[] {
  const idx = rows.findIndex(match);
  if (idx === -1) return [...rows, row];
  const next = rows.slice();
  next[idx] = row;
  return next;
}

export type SkillSyncSource = "backend" | "local";

// ── Skill-slot animation bindings ─────────────────────────────────────────────

export interface SkillBindingsController {
  bindings: SkillBinding[];
  source: SkillSyncSource;
  isLoading: boolean;
  /** Persist a slot binding (backend → local mirror; local-only on failure). */
  setBinding: (slot: number, baked: string, blend: number) => Promise<void>;
  clearBinding: (slot: number) => Promise<void>;
}

export function useSkillBindings(grudgeId: string): SkillBindingsController {
  const qc = useQueryClient();
  const q = useListSkillBindings(grudgeId, {
    query: { retry: false, queryKey: getListSkillBindingsQueryKey(grudgeId) },
  });
  const upsert = useUpsertSkillBinding();
  const del = useDeleteSkillBinding();

  const [local, setLocal] = useState<SkillBinding[]>(() =>
    readLocal<SkillBinding>(bindingsKey(grudgeId)),
  );
  useEffect(() => {
    setLocal(readLocal<SkillBinding>(bindingsKey(grudgeId)));
  }, [grudgeId]);

  const fromApi = !!q.data;
  const bindings = fromApi ? (q.data as SkillBinding[]) : local;
  const source: SkillSyncSource = fromApi ? "backend" : "local";

  const setBinding = useCallback(
    async (slot: number, baked: string, blend: number) => {
      const row: SkillBinding = { slot, baked, blend };
      const nextLocal = upsertRow(
        readLocal<SkillBinding>(bindingsKey(grudgeId)),
        row,
        (r) => r.slot === slot,
      );
      writeLocal(bindingsKey(grudgeId), nextLocal);
      setLocal(nextLocal);
      try {
        await upsert.mutateAsync({ grudgeId, slot, data: { baked, blend } });
        void qc.invalidateQueries({
          queryKey: getListSkillBindingsQueryKey(grudgeId),
        });
      } catch {
        /* backend down — local mirror is the source */
      }
    },
    [grudgeId, upsert, qc],
  );

  const clearBinding = useCallback(
    async (slot: number) => {
      const nextLocal = readLocal<SkillBinding>(bindingsKey(grudgeId)).filter(
        (r) => r.slot !== slot,
      );
      writeLocal(bindingsKey(grudgeId), nextLocal);
      setLocal(nextLocal);
      try {
        await del.mutateAsync({ grudgeId, slot });
        void qc.invalidateQueries({
          queryKey: getListSkillBindingsQueryKey(grudgeId),
        });
      } catch {
        /* already cleared locally */
      }
    },
    [grudgeId, del, qc],
  );

  return { bindings, source, isLoading: q.isLoading, setBinding, clearBinding };
}

// ── Weapon-skill VFX overrides ────────────────────────────────────────────────

export interface SkillVfxController {
  overrides: SkillVfxOverride[];
  source: SkillSyncSource;
  isLoading: boolean;
  setOverride: (
    skillId: string,
    config: Record<string, unknown>,
  ) => Promise<void>;
  clearOverride: (skillId: string) => Promise<void>;
}

export function useSkillVfx(grudgeId: string): SkillVfxController {
  const qc = useQueryClient();
  const q = useListSkillVfx(grudgeId, {
    query: { retry: false, queryKey: getListSkillVfxQueryKey(grudgeId) },
  });
  const upsert = useUpsertSkillVfx();
  const del = useDeleteSkillVfx();

  const [local, setLocal] = useState<SkillVfxOverride[]>(() =>
    readLocal<SkillVfxOverride>(vfxKey(grudgeId)),
  );
  useEffect(() => {
    setLocal(readLocal<SkillVfxOverride>(vfxKey(grudgeId)));
  }, [grudgeId]);

  const fromApi = !!q.data;
  const overrides = fromApi ? (q.data as SkillVfxOverride[]) : local;
  const source: SkillSyncSource = fromApi ? "backend" : "local";

  const setOverride = useCallback(
    async (skillId: string, config: Record<string, unknown>) => {
      const row: SkillVfxOverride = { skillId, config };
      const nextLocal = upsertRow(
        readLocal<SkillVfxOverride>(vfxKey(grudgeId)),
        row,
        (r) => r.skillId === skillId,
      );
      writeLocal(vfxKey(grudgeId), nextLocal);
      setLocal(nextLocal);
      try {
        await upsert.mutateAsync({ grudgeId, skillId, data: { config } });
        void qc.invalidateQueries({
          queryKey: getListSkillVfxQueryKey(grudgeId),
        });
      } catch {
        /* backend down — local mirror is the source */
      }
    },
    [grudgeId, upsert, qc],
  );

  const clearOverride = useCallback(
    async (skillId: string) => {
      const nextLocal = readLocal<SkillVfxOverride>(vfxKey(grudgeId)).filter(
        (r) => r.skillId !== skillId,
      );
      writeLocal(vfxKey(grudgeId), nextLocal);
      setLocal(nextLocal);
      try {
        await del.mutateAsync({ grudgeId, skillId });
        void qc.invalidateQueries({
          queryKey: getListSkillVfxQueryKey(grudgeId),
        });
      } catch {
        /* already cleared locally */
      }
    },
    [grudgeId, del, qc],
  );

  return { overrides, source, isLoading: q.isLoading, setOverride, clearOverride };
}
