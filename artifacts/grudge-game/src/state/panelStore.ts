import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { RaceId } from "@workspace/character-kit";
import {
  type MasteryAllocation,
  MASTERY_TREE_BY_ID,
  allocateMasteryNode,
  deallocateMasteryNode,
  resetMasteryTree,
} from "@workspace/game-content";
import { BARE_HAND_TOOL } from "@workspace/game-content";
import { type GearState, EMPTY_GEAR } from "@/lib/inventory";
import type { ClassBarSlots } from "@/pages/world/worldClassSkills";

/* ============================================================================
 * Single typed domain store for the Main Panel (/game/panel) and the Character
 * window (/game/character).
 *
 * This replaces the ad-hoc `usePersisted` hook (which scattered one
 * `localStorage` key per slice under the `grudge-panel:` prefix) and the loose
 * domain `useState` that previously lived in the components.
 *
 * On first run the store seeds itself from the legacy `grudge-panel:*` keys so
 * existing players keep their crafting / quest / upgrade / character progress.
 * Purely ephemeral UI state (active tab, hovered skill, tooltip position, etc.)
 * stays as local component state — only durable domain state lives here.
 * ========================================================================== */

export interface QuestProgress {
  tracked: string[];
  claimed: string[];
}

/** What the left-column loadout selector currently points at. */
export type LoadoutSelection =
  | { kind: "class"; classId: string }
  | { kind: "harvest"; toolId: string };

type Updater<T> = T | ((prev: T) => T);

function apply<T>(prev: T, next: Updater<T>): T {
  return typeof next === "function" ? (next as (p: T) => T)(prev) : next;
}

export interface PanelState {
  // ── Panel domain ──────────────────────────────────────────────────────────
  activeEntityId: string;
  craftCounts: Record<string, Record<string, number>>;
  questState: Record<string, QuestProgress>;
  upgradeLevels: Record<string, Record<string, number>>;
  /** Recipe ids the player has starred in the Quick Crafting tab (global). */
  craftFavorites: string[];
  attrOverrides: Record<string, Record<string, number>>;
  selectedLoadout: LoadoutSelection;
  /** Race the loadout builds onto in the 3D world (/game/world). */
  race: RaceId;
  /** Mutable player gear (paper doll + bag) for the equipment loadout UI. */
  gear: GearState;
  /** Weapon-mastery talent allocations, keyed per entity then by tree→node. */
  masteryAlloc: Record<string, MasteryAllocation>;
  /**
   * The active mastery specialization per entity (a tree id). Mastery only buffs
   * weapons of its own type, so the character sheet folds in just this tree.
   */
  activeMasteryTree: Record<string, string>;

  // ── Character window domain ─────────────────────────────────────────────────
  level: number;
  attrStore: Record<string, Record<string, number>>;
  skillStore: Record<string, string[]>;
  /** Per-class Z/X/C bar assignments for /world dev casting. */
  worldClassBar: Record<string, ClassBarSlots>;

  // ── Actions ─────────────────────────────────────────────────────────────────
  setActiveEntityId: (id: string) => void;
  setCraftCounts: (next: Updater<Record<string, Record<string, number>>>) => void;
  setQuestState: (next: Updater<Record<string, QuestProgress>>) => void;
  setUpgradeLevels: (next: Updater<Record<string, Record<string, number>>>) => void;
  toggleCraftFavorite: (recipeId: string) => void;
  setAttrOverrides: (next: Updater<Record<string, Record<string, number>>>) => void;
  setSelectedLoadout: (sel: LoadoutSelection) => void;
  setRace: (id: RaceId, opts?: { resetLoadout?: boolean }) => void;
  setGear: (next: Updater<GearState>) => void;
  allocateMastery: (entityId: string, level: number, treeId: string, nodeId: string) => void;
  deallocateMastery: (entityId: string, treeId: string, nodeId: string) => void;
  resetMasteryTree: (entityId: string, treeId: string) => void;
  resetAllMastery: (entityId: string) => void;
  setActiveMasteryTree: (entityId: string, treeId: string) => void;
  setLevel: (n: number) => void;
  setAttrStore: (next: Updater<Record<string, Record<string, number>>>) => void;
  setSkillStore: (next: Updater<Record<string, string[]>>) => void;
  setWorldClassBar: (classId: string, bar: ClassBarSlots) => void;
}

/** Read a legacy `grudge-panel:<key>` value, falling back when absent/bad. */
function legacy<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(`grudge-panel:${key}`);
    return raw != null ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const STORAGE_KEY = "grudge:panel-store";

export const usePanelStore = create<PanelState>()(
  persist(
    (set) => ({
      activeEntityId: "player",
      craftCounts: legacy("craftCounts", {}),
      questState: legacy("quests", {}),
      upgradeLevels: legacy("upgrades", {}),
      craftFavorites: legacy("craftFavorites", [] as string[]),
      attrOverrides: {},
      selectedLoadout: { kind: "harvest", toolId: BARE_HAND_TOOL.id },
      race: "barbarians",
      gear: EMPTY_GEAR,
      masteryAlloc: {},
      activeMasteryTree: {},

      // Test characters start at level 20 so every class skill tier
      // (0/1/5/10/15/20) is unlocked — floor any older legacy value too.
      level: Math.max(20, legacy("character:level", 20)),
      attrStore: legacy("character:attrs", {}),
      skillStore: legacy("character:skills", {}),
      worldClassBar: {},

      setActiveEntityId: (id) => set({ activeEntityId: id }),
      setCraftCounts: (next) => set((s) => ({ craftCounts: apply(s.craftCounts, next) })),
      setQuestState: (next) => set((s) => ({ questState: apply(s.questState, next) })),
      setUpgradeLevels: (next) => set((s) => ({ upgradeLevels: apply(s.upgradeLevels, next) })),
      toggleCraftFavorite: (recipeId) =>
        set((s) => ({
          craftFavorites: s.craftFavorites.includes(recipeId)
            ? s.craftFavorites.filter((id) => id !== recipeId)
            : [...s.craftFavorites, recipeId],
        })),
      setAttrOverrides: (next) => set((s) => ({ attrOverrides: apply(s.attrOverrides, next) })),
      setSelectedLoadout: (sel) => set({ selectedLoadout: sel }),
      setRace: (id, opts) =>
        opts?.resetLoadout === false
          ? set({ race: id })
          : set({
              race: id,
              selectedLoadout: { kind: "harvest", toolId: BARE_HAND_TOOL.id },
              gear: EMPTY_GEAR,
            }),
      setGear: (next) => set((s) => ({ gear: apply(s.gear, next) })),

      allocateMastery: (entityId, level, treeId, nodeId) =>
        set((s) => {
          const tree = MASTERY_TREE_BY_ID[treeId as keyof typeof MASTERY_TREE_BY_ID];
          const node = tree?.nodes.find((n) => n.id === nodeId);
          if (!tree || !node) return {};
          const next = allocateMasteryNode(s.masteryAlloc[entityId] ?? {}, level, tree, node);
          if (!next) return {};
          return { masteryAlloc: { ...s.masteryAlloc, [entityId]: next } };
        }),
      deallocateMastery: (entityId, treeId, nodeId) =>
        set((s) => {
          const tree = MASTERY_TREE_BY_ID[treeId as keyof typeof MASTERY_TREE_BY_ID];
          const node = tree?.nodes.find((n) => n.id === nodeId);
          if (!tree || !node) return {};
          const next = deallocateMasteryNode(s.masteryAlloc[entityId] ?? {}, tree, node);
          if (!next) return {};
          return { masteryAlloc: { ...s.masteryAlloc, [entityId]: next } };
        }),
      resetMasteryTree: (entityId, treeId) =>
        set((s) => ({
          masteryAlloc: {
            ...s.masteryAlloc,
            [entityId]: resetMasteryTree(s.masteryAlloc[entityId] ?? {}, treeId),
          },
        })),
      resetAllMastery: (entityId) =>
        set((s) => ({ masteryAlloc: { ...s.masteryAlloc, [entityId]: {} } })),
      setActiveMasteryTree: (entityId, treeId) =>
        set((s) => ({ activeMasteryTree: { ...s.activeMasteryTree, [entityId]: treeId } })),
      setLevel: (n) => set({ level: n }),
      setAttrStore: (next) => set((s) => ({ attrStore: apply(s.attrStore, next) })),
      setSkillStore: (next) => set((s) => ({ skillStore: apply(s.skillStore, next) })),
      setWorldClassBar: (classId, bar) =>
        set((s) => ({ worldClassBar: { ...s.worldClassBar, [classId]: bar } })),
    }),
    {
      name: STORAGE_KEY,
      version: 7,
      // v1→v2: test characters start at (at least) level 20 so every class skill
      // tier (0/1/5/10/15/20) is unlocked and testable. Bump existing saves up,
      // never downgrade a higher level.
      // v2→v3: introduce per-entity weapon-mastery allocations — default to an
      // empty map for existing saves. All other persisted fields pass through.
      // v3→v4: add the per-entity active mastery specialization (tree id) —
      // default to an empty map (the panel falls back to the first tree).
      // v4→v5: add the global Quick Crafting favorites list — default to empty.
      // v5→v6: per-class /world Z/X/C bar assignments — default to empty.
      // v6→v7: unarmed race start — harvest loadout + empty gear (grudge6 truth).
      migrate: (persisted, version) => {
        const s = (persisted ?? {}) as Partial<PanelState>;
        const lvl = Number.isFinite(s.level as number) ? (s.level as number) : 0;
        const unarmed =
          version < 7
            ? {
                selectedLoadout: { kind: "harvest" as const, toolId: BARE_HAND_TOOL.id },
                gear: EMPTY_GEAR,
              }
            : {};
        return {
          ...s,
          ...unarmed,
          level: Math.max(lvl, 20),
          masteryAlloc: s.masteryAlloc ?? {},
          activeMasteryTree: s.activeMasteryTree ?? {},
          craftFavorites: s.craftFavorites ?? [],
          worldClassBar: s.worldClassBar ?? {},
        } as PanelState;
      },
      storage: createJSONStorage(() => localStorage),
      // Persist only durable domain state — never transient UI like activeEntityId.
      partialize: (s) => ({
        craftCounts: s.craftCounts,
        questState: s.questState,
        upgradeLevels: s.upgradeLevels,
        craftFavorites: s.craftFavorites,
        attrOverrides: s.attrOverrides,
        selectedLoadout: s.selectedLoadout,
        race: s.race,
        gear: s.gear,
        masteryAlloc: s.masteryAlloc,
        activeMasteryTree: s.activeMasteryTree,
        level: s.level,
        attrStore: s.attrStore,
        skillStore: s.skillStore,
        worldClassBar: s.worldClassBar,
      }),
    },
  ),
);
