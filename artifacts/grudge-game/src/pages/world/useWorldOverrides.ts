// ── /world durable overrides sync (client data layer) ─────────────────────────
//
// Layers the durable backend (api-server → Postgres, GET/PUT /world-overrides/:gid)
// on top of the localStorage-backed binding + VFX singletons. The server is the
// source of truth when reachable: on mount we hydrate the singletons from the
// account's saved snapshot. `persist()` pushes the current snapshots back. Every
// path degrades gracefully — if the backend is unreachable the singletons keep
// their localStorage copy and edits stay local, exactly like character saves.

import { useCallback, useEffect, useRef } from "react";
import {
  useGetWorldOverrides,
  useUpsertWorldOverrides,
  getGetWorldOverridesQueryKey,
} from "@workspace/api-client-react";
import {
  applyAnimBindingsSnapshot,
  snapshotAnimBindings,
  type AnimBindings,
} from "./animBindings";
import {
  applyVfxSnapshot,
  snapshotVfxOverrides,
  type SkillVfxConfig,
} from "./skillVfx";

export type WorldOverridesSource = "backend" | "local";

export interface WorldOverridesSync {
  /** True once the initial backend read has settled (success or failure). */
  ready: boolean;
  source: WorldOverridesSource;
  isSaving: boolean;
  /** Push the current binding + VFX snapshots to the backend; never throws. */
  persist: () => Promise<boolean>;
}

export function useWorldOverridesSync(accountGid: string): WorldOverridesSync {
  const q = useGetWorldOverrides(accountGid, {
    query: { retry: false, queryKey: getGetWorldOverridesQueryKey(accountGid) },
  });
  const upsert = useUpsertWorldOverrides();
  // Hydrate the singletons from the backend exactly once per account so manual
  // edits made after hydration are never clobbered by a late refetch.
  const hydratedFor = useRef<string | null>(null);

  useEffect(() => {
    if (!q.data || hydratedFor.current === accountGid) return;
    hydratedFor.current = accountGid;
    const bindings = q.data.bindings as Partial<AnimBindings> | undefined;
    const vfx = q.data.vfx as Record<string, SkillVfxConfig> | undefined;
    if (bindings) applyAnimBindingsSnapshot(bindings);
    if (vfx) applyVfxSnapshot(vfx);
  }, [q.data, accountGid]);

  const persist = useCallback(async (): Promise<boolean> => {
    const data = {
      bindings: snapshotAnimBindings() as unknown as Record<string, unknown>,
      vfx: snapshotVfxOverrides() as unknown as Record<string, unknown>,
    };
    try {
      await upsert.mutateAsync({ gid: accountGid, data });
      return true;
    } catch {
      // Backend unreachable — localStorage already holds the change.
      return false;
    }
  }, [accountGid, upsert]);

  return {
    ready: !q.isLoading,
    source: q.data ? "backend" : "local",
    isSaving: upsert.isPending,
    persist,
  };
}
