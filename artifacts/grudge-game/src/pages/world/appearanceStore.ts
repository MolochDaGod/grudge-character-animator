import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  pickInclusiveMeshDefaults,
  resolveActiveCustomizationFromVisible,
  type ActiveCustomization,
  type BodyProfile,
  type HeadProfile,
} from "@workspace/character-kit";

/* ============================================================================
 * Live-character appearance (mesh visibility / variant) for the 3D world.
 *
 * Ported from the character-viewer lab (useCharacterStore mesh section +
 * MeshPanel). In the lab the user shows / hides individual FBX mesh parts and
 * "solos" a variant within a category (e.g. swap which head is shown). Here the
 * same overrides apply to the LIVE world character on top of the equipped gear
 * preset, so the player can re-skin their character without touching the loadout.
 *
 * Model: `meshOverrides[name]` is an explicit show(true)/hide(false) override
 * for a mesh by node name. Absent = use the gear preset's default visibility
 * (GameCharacter snapshots that per load). This makes "reset" / "clear" restore
 * the preset default without reloading the character.
 *
 * `liveMeshes` is the transient list GameCharacter publishes each time it applies
 * appearance — the panel renders toggles from it (names + effective visibility).
 * `appearanceRev` is a monotonic token GameCharacter watches to re-apply.
 * ========================================================================== */

export interface LiveMesh {
  name: string;
  visible: boolean;
}

export interface AppearanceState {
  // ── Durable (persisted) ─────────────────────────────────────────────────────
  /** Per-mesh forced visibility; absent = use the gear preset default. */
  meshOverrides: Record<string, boolean>;

  // ── Live (transient) ────────────────────────────────────────────────────────
  /** Race of the currently loaded character (for profile lookups). */
  raceId: string | null;
  /** Meshes on the currently loaded character + their effective visibility. */
  liveMeshes: LiveMesh[];
  /** Resolved head/body profiles for the live visible mesh set. */
  activeCustomization: ActiveCustomization | null;
  /** Monotonic token bumped whenever overrides change, watched by GameCharacter. */
  appearanceRev: number;

  // ── Actions ─────────────────────────────────────────────────────────────────
  /** Force a mesh visible / hidden (creates an override) and re-apply. */
  setMeshOverride: (name: string, visible: boolean) => void;
  /** Drop a mesh's override so it reverts to the preset default, and re-apply. */
  clearMeshOverride: (name: string) => void;
  /** Show only `name` within `group` (hide the rest) — a variant swap. */
  soloMesh: (name: string, group: string[]) => void;
  /** Swap to the race's inclusive bare-face + light-body defaults when available. */
  applyInclusiveDefaults: () => void;
  /** Clear every override (back to the raw gear preset) and re-apply. */
  resetAppearance: () => void;
  /** GameCharacter publishes the live mesh list after each apply (no rev bump). */
  publishLiveMeshes: (list: LiveMesh[], raceId?: string | null) => void;
}

export const useAppearanceStore = create<AppearanceState>()(
  persist(
    (set, get) => ({
      meshOverrides: {},

      raceId: null,
      liveMeshes: [],
      activeCustomization: null,
      appearanceRev: 0,

      setMeshOverride: (name, visible) =>
        set((s) => ({
          meshOverrides: { ...s.meshOverrides, [name]: visible },
          appearanceRev: s.appearanceRev + 1,
        })),

      clearMeshOverride: (name) =>
        set((s) => {
          if (!(name in s.meshOverrides)) return s;
          const next = { ...s.meshOverrides };
          delete next[name];
          return { meshOverrides: next, appearanceRev: s.appearanceRev + 1 };
        }),

      soloMesh: (name, group) =>
        set((s) => {
          const next = { ...s.meshOverrides };
          for (const id of group) next[id] = id === name;
          return { meshOverrides: next, appearanceRev: s.appearanceRev + 1 };
        }),

      applyInclusiveDefaults: () => {
        const raceId = get().raceId;
        if (!raceId) return;
        const { headMeshId, bodyMeshId } = pickInclusiveMeshDefaults(raceId);
        const headMeshes = get().liveMeshes
          .filter((m) => categoryForMesh(m.name) === "head")
          .map((m) => m.name);
        const bodyMeshes = get().liveMeshes
          .filter((m) => categoryForMesh(m.name) === "body")
          .map((m) => m.name);
        const next = { ...get().meshOverrides };
        if (headMeshId && headMeshes.includes(headMeshId)) {
          for (const id of headMeshes) next[id] = id === headMeshId;
        }
        if (bodyMeshId && bodyMeshes.includes(bodyMeshId)) {
          for (const id of bodyMeshes) next[id] = id === bodyMeshId;
        }
        set((s) => ({ meshOverrides: next, appearanceRev: s.appearanceRev + 1 }));
      },

      resetAppearance: () =>
        set((s) => ({ meshOverrides: {}, appearanceRev: s.appearanceRev + 1 })),

      publishLiveMeshes: (list, raceId) =>
        set(() => {
          const rid = raceId ?? null;
          const visible = list.filter((m) => m.visible).map((m) => m.name);
          return {
            raceId: rid,
            liveMeshes: list,
            activeCustomization: rid
              ? resolveActiveCustomizationFromVisible(rid, visible)
              : null,
          };
        }),
    }),
    {
      name: "grudge-world-appearance",
      storage: createJSONStorage(() => localStorage),
      // Only the durable overrides persist; the live mesh list + rev are runtime.
      partialize: (s) => ({ meshOverrides: s.meshOverrides }),
    },
  ),
);

// ── Mesh categorisation (lucide-labelled, regex-derived) ──────────────────────
// The lab's RACE_MESH_CATALOG lives in the character-viewer artifact and leaf
// artifacts can't import each other, so categories are derived from the unified
// Bip001 `<ABBR>_<part>_<variant>` naming instead of a duplicated catalog.
export type MeshCategoryId =
  | "head"
  | "body"
  | "arms"
  | "legs"
  | "shoulders"
  | "weapons"
  | "shields"
  | "extras"
  | "other";

export const MESH_CATEGORY_LABEL: Record<MeshCategoryId, string> = {
  head: "Head",
  body: "Body",
  arms: "Arms",
  legs: "Legs",
  shoulders: "Shoulders",
  weapons: "Weapons",
  shields: "Shields",
  extras: "Extras",
  other: "Other",
};

export const MESH_CATEGORY_ORDER: MeshCategoryId[] = [
  "head",
  "body",
  "arms",
  "legs",
  "shoulders",
  "shields",
  "weapons",
  "extras",
  "other",
];

export function categoryForMesh(name: string): MeshCategoryId {
  const n = name.toLowerCase();
  if (/shoulder/.test(n)) return "shoulders";
  if (/head|helm|hood|crown|visor/.test(n)) return "head";
  if (/body|torso|chest|armor|armour/.test(n)) return "body";
  if (/arm|bracer|gauntlet|hand|glove/.test(n)) return "arms";
  if (/leg|boot|greave|pant|thigh/.test(n)) return "legs";
  if (/shield/.test(n)) return "shields";
  if (/axe|sword|hammer|mace|staff|bow|spear|dagger|weapon|blade/.test(n))
    return "weapons";
  if (/quiver|bag|satchel|xtra|extra|wood|prop|cape|cloak/.test(n))
    return "extras";
  return "other";
}

export type { HeadProfile, BodyProfile, ActiveCustomization };
