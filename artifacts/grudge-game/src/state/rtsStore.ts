import { create } from "zustand";

export type RtsEntityKind = "unit" | "building" | "node" | "team";

export type RtsOrder =
  | "move"
  | "attack"
  | "defend"
  | "follow"
  | "harvest"
  | "craft"
  | "refine"
  | "patrol"
  | "hold";

export interface RtsEntity {
  id: string;
  kind: RtsEntityKind;
  label: string;
  hpFrac?: number;
}

export interface RtsGroup {
  id: string;
  label: string;
  memberIds: string[];
}

interface RtsState {
  selectedIds: string[];
  groups: RtsGroup[];
  activeGroupId: string | null;
  pendingOrder: RtsOrder | null;
  log: string[];

  select: (ids: string[], additive?: boolean) => void;
  clearSelection: () => void;
  setPendingOrder: (order: RtsOrder | null) => void;
  issueOrder: (order: RtsOrder, targetLabel?: string) => void;
  createGroup: (label: string) => void;
  assignToGroup: (groupId: string, entityIds: string[]) => void;
  deployTeam: (groupId: string, mission: string) => void;
}

let groupSeq = 1;

export const useRtsStore = create<RtsState>((set, get) => ({
  selectedIds: [],
  groups: [
    { id: "team_alpha", label: "Alpha Squad", memberIds: ["ally_ranger", "ally_priest"] },
    { id: "team_beta", label: "Harvest Crew", memberIds: ["ally_wood", "ally_stone"] },
  ],
  activeGroupId: "team_alpha",
  pendingOrder: null,
  log: ["RTS mode — click units or buildings to select, then issue an order."],

  select: (ids, additive = false) =>
    set((s) => ({
      selectedIds: additive ? [...new Set([...s.selectedIds, ...ids])] : ids,
    })),

  clearSelection: () => set({ selectedIds: [], pendingOrder: null }),

  setPendingOrder: (order) => set({ pendingOrder: order }),

  issueOrder: (order, targetLabel) => {
    const sel = get().selectedIds;
    const who = sel.length ? sel.join(", ") : "selection";
    const msg = targetLabel
      ? `Order ${order} → ${targetLabel} (${who})`
      : `Order ${order} (${who})`;
    set((s) => ({ log: [...s.log.slice(-19), msg], pendingOrder: null }));
  },

  createGroup: (label) => {
    const id = `group_${groupSeq++}`;
    set((s) => ({
      groups: [...s.groups, { id, label, memberIds: [...s.selectedIds] }],
      activeGroupId: id,
    }));
  },

  assignToGroup: (groupId, entityIds) =>
    set((s) => ({
      groups: s.groups.map((g) =>
        g.id === groupId
          ? { ...g, memberIds: [...new Set([...g.memberIds, ...entityIds])] }
          : g,
      ),
    })),

  deployTeam: (groupId, mission) => {
    const g = get().groups.find((x) => x.id === groupId);
    set((s) => ({
      log: [
        ...s.log.slice(-19),
        `Deployed ${g?.label ?? groupId} — ${mission}`,
      ],
      activeGroupId: groupId,
    }));
  },
}));

/** Demo entities for the RTS HUD shell until world raycast selection ships. */
export const DEMO_RTS_ENTITIES: RtsEntity[] = [
  { id: "bld_workbench", kind: "building", label: "Workbench", hpFrac: 1 },
  { id: "bld_smelter", kind: "building", label: "Smelter", hpFrac: 0.85 },
  { id: "bld_farm", kind: "building", label: "Farm Plot", hpFrac: 1 },
  { id: "node_ore", kind: "node", label: "Iron Vein", hpFrac: 0.6 },
  { id: "node_tree", kind: "node", label: "Oak Grove", hpFrac: 0.9 },
  { id: "ally_ranger", kind: "unit", label: "Ranger", hpFrac: 0.92 },
  { id: "ally_priest", kind: "unit", label: "Mage Priest", hpFrac: 0.7 },
  { id: "ally_wood", kind: "unit", label: "Woodcutter", hpFrac: 1 },
  { id: "ally_stone", kind: "unit", label: "Miner", hpFrac: 0.88 },
];