// ─── Harvest tools (viewer) ────────────────────────────────────────────────────
//
// Thin viewer-side adapter over the shared @workspace/game-content harvest data.
// game-content is the single source of truth for tool defs, the node catalog and
// the cycle order; this module only adds what the 3D viewer needs on top of it:
//
//   1. the SEAM that maps a tool's gather `animKey` → an existing viewer clip
//      used as an INERT placeholder until the real gather-animation clip ships;
//   2. the hand-bone socket → Bip001 bone name resolution (reusing weapons.ts);
//   3. a "would equip this mesh" resolver that stays inert while no tool mesh
//      exists in the asset pack (every tool is flagged `awaitingAsset`).
//
// When the real tool meshes + gather clips arrive, drop them into
// GATHER_CLIP_FOR_KEY (clip names) and the tool `model`/`awaitingAsset` fields in
// game-content — no other viewer code needs to change.

import {
  HARVEST_TOOLS,
  HARVEST_TOOLS_WITH_HAND,
  HARVEST_TOOL_BY_ID,
  BARE_HAND_TOOL,
  TOOL_CYCLE_ORDER,
  HARVEST_NODE_KINDS,
  HARVEST_NODE_BY_ID,
  nodesForTool,
  toolForNode,
  type HarvestToolDef,
  type HarvestNodeKind,
  type HandSocket,
} from "@workspace/game-content";
import type { AnimationClip } from "./animations";
import {
  LOCOMOTION_ANIMS,
  ACTION_ANIMS,
  WEAPON_PACKS,
  RACE_SPECIFIC_ANIMS,
} from "./animations";

export {
  HARVEST_TOOLS,
  HARVEST_TOOLS_WITH_HAND,
  HARVEST_TOOL_BY_ID,
  BARE_HAND_TOOL,
  TOOL_CYCLE_ORDER,
  HARVEST_NODE_KINDS,
  HARVEST_NODE_BY_ID,
  nodesForTool,
  toolForNode,
};
export type { HarvestToolDef, HarvestNodeKind, HandSocket };

// ─── Hand socket → Bip001 bone ──────────────────────────────────────────────────
// Mirrors weapons.ts HAND_BONE so a tool parents to the same skeleton sockets a
// weapon would. Tools are single-handed, so only the two hands are mapped.
export const TOOL_SOCKET_BONE: Record<HandSocket, string> = {
  rightHand: "Bip001 R Hand",
  leftHand: "Bip001 L Hand",
};

// ─── Gather-animation seam ──────────────────────────────────────────────────────
// Maps a game-content gather `animKey` → an EXISTING viewer clip name used as the
// inert placeholder. These are clearly labelled "awaiting asset" in the UI; swap
// the right-hand values for the real clip names once the gather pack ships.
export const GATHER_CLIP_FOR_KEY: Record<string, string> = {
  mine: "Harvest Swing",
  chop_tree: "Harvest Swing",
  harvest: "Harvest Swing",
  plant_seed: "Stand → Crouch",
  watering: "Patting",
};

/** Fallback gather clip name when a tool's animKey has no mapping. */
const DEFAULT_GATHER_CLIP = "Harvest Swing";

// One flat lookup of every clip the viewer can resolve a placeholder from.
const ALL_VIEWER_CLIPS: AnimationClip[] = [
  ...ACTION_ANIMS,
  ...LOCOMOTION_ANIMS,
  ...RACE_SPECIFIC_ANIMS,
  ...WEAPON_PACKS.flatMap((p) => p.anims),
];

function clipByName(name: string): AnimationClip | undefined {
  return ALL_VIEWER_CLIPS.find((c) => c.name === name);
}

/**
 * Resolve the (placeholder) gather AnimationClip a tool plays while harvesting.
 * Always returns a real, loadable clip so the seam is inert-but-functional:
 * the character performs a stand-in gather motion until the real clip ships.
 */
export function gatherClipForTool(toolId: string): AnimationClip {
  const tool =
    toolId === BARE_HAND_TOOL.id
      ? BARE_HAND_TOOL
      : HARVEST_TOOL_BY_ID[toolId] ?? BARE_HAND_TOOL;
  const wanted = GATHER_CLIP_FOR_KEY[tool.animKey] ?? DEFAULT_GATHER_CLIP;
  return (
    clipByName(wanted) ??
    clipByName(DEFAULT_GATHER_CLIP) ??
    LOCOMOTION_ANIMS[0]
  );
}
