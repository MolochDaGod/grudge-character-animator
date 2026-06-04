// ── Harvest tools ─────────────────────────────────────────────────────────────
//
// Tools are only equipped in harvest mode. Each tool attaches to a hand bone
// socket, plays a harvest animation, and gathers a set of harvest node types.
// This is the data contract the game uses to (a) parent the tool mesh to the
// right hand bone and (b) route the correct gather animation per node.

import type { WeaponType } from "./index";

export type HandSocket = "rightHand" | "leftHand";

export interface HarvestToolDef {
  id: string;
  label: string;
  /** Weapon family the tool behaves as (drives skill tree + swing). */
  type: WeaponType;
  /** Hand bone the tool mesh parents to. */
  socket: HandSocket;
  /** Animation key (animations.ts) played while gathering. */
  animKey: string;
  /** Harvest node ids/types this tool can gather. */
  gathers: string[];
  /** Optional GLTF/GLB model path under the shared assets. */
  model?: string;
  description: string;
}

export const HARVEST_TOOLS: HarvestToolDef[] = [
  {
    id: "tool.pickaxe",
    label: "Pickaxe",
    type: "pick",
    socket: "rightHand",
    animKey: "mine",
    gathers: ["node.ore", "node.stone", "node.crystal"],
    description: "Mines ore, stone and crystal nodes.",
  },
  {
    id: "tool.axe",
    label: "Felling Axe",
    type: "axe",
    socket: "rightHand",
    animKey: "chop_tree",
    gathers: ["node.tree", "node.deadwood"],
    description: "Chops trees and gathers wood.",
  },
  {
    id: "tool.sickle",
    label: "Sickle",
    type: "other",
    socket: "rightHand",
    animKey: "harvest",
    gathers: ["node.fiber", "node.herb", "node.crop"],
    description: "Harvests fiber, herbs and crops.",
  },
  {
    id: "tool.hoe",
    label: "Hoe",
    type: "other",
    socket: "rightHand",
    animKey: "plant_seed",
    gathers: ["node.soil"],
    description: "Tills soil and plants seeds.",
  },
  {
    id: "tool.watering_can",
    label: "Watering Can",
    type: "other",
    socket: "rightHand",
    animKey: "watering",
    gathers: ["node.crop"],
    description: "Waters planted crops.",
  },
];

export const HARVEST_TOOL_BY_ID: Record<string, HarvestToolDef> = Object.fromEntries(
  HARVEST_TOOLS.map((t) => [t.id, t]),
);

/** The order tools cycle through with the "harvest_cycle" action. */
export const TOOL_CYCLE_ORDER: string[] = HARVEST_TOOLS.map((t) => t.id);
