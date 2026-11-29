import { create } from "zustand";
import {
  DEFAULT_CAST_SPEC,
  IDLE_CAST_PROGRESS,
  normalizeCastExtend,
  type CastProgress,
  type CastSpec,
} from "@workspace/game-content";

export type HierarchyTab = "meshes" | "bones" | "attachments";
/** Five lab jobs — do not add a sixth junk drawer. */
export type InspectorTab = "animation" | "kit" | "skills" | "combat" | "bake";

export type EditorSelection =
  | { kind: "none" }
  | { kind: "bone"; name: string }
  | { kind: "mesh"; id: string }
  | { kind: "skill"; name: string }
  | { kind: "attachment"; id: string };

export interface ImpactLabConfig {
  showAoeRing: boolean;
  aoeRadius: number;
  aoeImpulse: number;
  aoeUp: number;
  falloff: boolean;
  ragdollOnHeavy: boolean;
  ragdollOnExplosion: boolean;
  explosionToken: number;
  lastExplosion: { x: number; z: number } | null;
}

const DEFAULT_IMPACT: ImpactLabConfig = {
  showAoeRing: true,
  aoeRadius: 2.4,
  aoeImpulse: 6,
  aoeUp: 2.5,
  falloff: true,
  ragdollOnHeavy: true,
  ragdollOnExplosion: false,
  explosionToken: 0,
  lastExplosion: null,
};

interface EditorStore {
  hierarchyTab: HierarchyTab;
  inspectorTab: InspectorTab;
  selection: EditorSelection;
  leftOpen: boolean;
  rightOpen: boolean;

  castSpec: CastSpec;
  castProgress: CastProgress;

  impactLab: ImpactLabConfig;

  setHierarchyTab: (tab: HierarchyTab) => void;
  setInspectorTab: (tab: InspectorTab) => void;
  select: (sel: EditorSelection) => void;
  toggleLeft: () => void;
  toggleRight: () => void;

  beginCast: (opts: {
    skillName: string;
    rel?: string | null;
    skillId?: string | null;
    extend?: number;
    durationSec: number;
    followRel?: string | null;
    channeling?: boolean;
  }) => void;
  setCastProgress: (progress: number) => void;
  endCast: () => void;
  chainFollow: () => void;

  patchImpactLab: (patch: Partial<ImpactLabConfig>) => void;
  triggerExplosion: (x: number, z: number) => void;
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  hierarchyTab: "bones",
  inspectorTab: "animation",
  selection: { kind: "none" },
  leftOpen: true,
  rightOpen: true,

  castSpec: { ...DEFAULT_CAST_SPEC },
  castProgress: { ...IDLE_CAST_PROGRESS },

  impactLab: { ...DEFAULT_IMPACT },

  setHierarchyTab: (hierarchyTab) => set({ hierarchyTab }),
  setInspectorTab: (inspectorTab) => set({ inspectorTab }),
  select: (selection) => set({ selection }),
  toggleLeft: () => set((s) => ({ leftOpen: !s.leftOpen })),
  toggleRight: () => set((s) => ({ rightOpen: !s.rightOpen })),

  beginCast: ({
    skillName,
    rel = null,
    skillId = null,
    extend = 1,
    durationSec,
    followRel = null,
    channeling = true,
  }) => {
    const norm = normalizeCastExtend(extend);
    set((s) => ({
      castSpec: {
        ...s.castSpec,
        rel,
        skillId,
        extend: norm,
        followRel,
        token: s.castSpec.token + 1,
        followToken: 0,
        vfx: true,
      },
      castProgress: {
        active: true,
        skillName,
        progress: 0,
        durationSec,
        extend: norm,
        channeling,
      },
      inspectorTab: "animation",
    }));
  },

  setCastProgress: (progress) =>
    set((s) => ({
      castProgress: {
        ...s.castProgress,
        progress: Math.max(0, Math.min(1, progress)),
      },
    })),

  endCast: () =>
    set((s) => ({
      castProgress: { ...IDLE_CAST_PROGRESS },
      castSpec: {
        ...s.castSpec,
        rel: null,
        skillId: null,
        followRel: null,
        extend: 1,
      },
    })),

  chainFollow: () =>
    set((s) => ({
      castSpec: { ...s.castSpec, followToken: s.castSpec.followToken + 1 },
    })),

  patchImpactLab: (patch) =>
    set((s) => ({ impactLab: { ...s.impactLab, ...patch } })),

  triggerExplosion: (x, z) =>
    set((s) => ({
      impactLab: {
        ...s.impactLab,
        explosionToken: s.impactLab.explosionToken + 1,
        lastExplosion: { x, z },
      },
      inspectorTab: "combat",
    })),
}));