// Curated harvest loadout (player-facing).
//
// @workspace/game-content (read-only) defines mining/woodcutting tools
// (pickaxe, axe, sickle) and has no knife. The harvest loadout the player
// equips is a smaller, gathering-only set: bare hands for crops/herbs/fibers,
// a knife for skinning, and the hoe + watering can for farming (incl. livestock
// and cooking support). The skinning knife is added locally here since it does
// not exist in the shared catalog.

import {
  HARVEST_TOOL_BY_ID,
  HARVEST_NODE_BY_ID,
  BARE_HAND_TOOL,
  type HarvestToolDef,
  type HarvestNodeKind,
} from "@workspace/game-content";

export const SKINNING_KNIFE: HarvestToolDef = {
  id: "tool.knife",
  label: "Skinning Knife",
  type: "other",
  socket: "rightHand",
  animKey: "skin",
  gathers: ["node.fiber", "node.herb", "node.hide"],
  glyph: "🔪",
  awaitingAsset: true,
  description: "Skins felled livestock and beasts for hide and meat.",
};

export const HARVEST_LOADOUT: HarvestToolDef[] = [
  {
    ...BARE_HAND_TOOL,
    gathers: ["node.fiber", "node.herb", "node.crop"],
    description: "Gather crops, herbs and fibers by hand — no tool needed.",
  },
  SKINNING_KNIFE,
  { ...HARVEST_TOOL_BY_ID["tool.pickaxe"], description: "Mine ore, stone and crystal nodes." },
  { ...HARVEST_TOOL_BY_ID["tool.axe"], label: "Hatchet", description: "Chop trees and gather wood." },
  { ...HARVEST_TOOL_BY_ID["tool.hoe"], description: "Till soil and tend crops, and raise or lower terrain to shape the land — the core of farming." },
  { ...HARVEST_TOOL_BY_ID["tool.watering_can"], description: "Water crops and support livestock & cooking." },
  { ...HARVEST_TOOL_BY_ID["tool.fishingrod"], description: "Cast into fishing spots to reel in fish." },
];

export const HARVEST_LOADOUT_BY_ID: Record<string, HarvestToolDef> = Object.fromEntries(
  HARVEST_LOADOUT.map((t) => [t.id, t]),
);

/** Resolve a curated-loadout tool by id (bare hands when unknown). */
export function harvestToolById(id: string): HarvestToolDef {
  return HARVEST_LOADOUT_BY_ID[id] ?? BARE_HAND_TOOL;
}

/** Order the "cycle tool" action steps through — the curated tools, sans bare hands. */
export const HARVEST_CYCLE_ORDER: string[] = HARVEST_LOADOUT.filter(
  (t) => t.id !== BARE_HAND_TOOL.id,
).map((t) => t.id);

/** Nodes a curated-loadout tool gathers (resolves the tool's own gathers list). */
export function loadoutNodesForTool(toolId: string): HarvestNodeKind[] {
  return harvestToolById(toolId)
    .gathers.map((id) => HARVEST_NODE_BY_ID[id])
    .filter((n): n is HarvestNodeKind => Boolean(n));
}
