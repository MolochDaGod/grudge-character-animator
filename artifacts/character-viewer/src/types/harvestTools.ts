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
/**
 * Gather animKey → viewer clip label used as a fallback picker name.
 * Preferred path: fire the baked ANIM_BY_KEY path via Studio director (see
 * useHarvestActions). These labels remain for Skill-Forge-style FBX pickers.
 */
export const GATHER_CLIP_FOR_KEY: Record<string, string> = {
  mine: "Overhead Smash",
  chop_tree: "Overhead Smash",
  harvest: "Cleave",
  plant_seed: "Cast Timer / Work Hands",
  watering: "Cast Timer / Work Hands",
  skin: "Thrust",
  fish: "Throw",
  fishing_cast: "Throw",
  sword_attack_c: "Overhead Smash",
  apply_bandage: "Cast Timer / Work Hands",
};

// ─── Curated harvest loadout ─────────────────────────────────────────────────────
// game-content (read-only) defines mining/woodcutting tools (pickaxe, axe, sickle)
// and has no knife. The player-facing harvest loadout is a smaller, gathering-only
// set: bare hands for crops/herbs/fibers, a knife for skinning, and the hoe +
// watering can for farming (incl. livestock and cooking support). The knife is
// added locally here since it does not exist in the shared catalog.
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

// Camp utility items (type "other"). Like the knife, these are local additions
// not in the shared game-content tool set; they gather no nodes and await their
// real 3D/asset + gameplay wiring (cooking, smelting, ally job-assignment).
export const AUTO_COOKER: HarvestToolDef = {
  id: "tool.cooker",
  label: "Auto Cooker",
  type: "other",
  socket: "rightHand",
  animKey: "harvest",
  gathers: [],
  glyph: "🍲",
  awaitingAsset: true,
  description: "Camp cooker that turns gathered ingredients into meals on its own.",
};

export const SMELTER: HarvestToolDef = {
  id: "tool.smelter",
  label: "Smelter",
  type: "other",
  socket: "rightHand",
  animKey: "harvest",
  gathers: [],
  glyph: "🔥",
  awaitingAsset: true,
  description: "Camp furnace that smelts raw ore into refined metal.",
};

export const ALLY_BOOK: HarvestToolDef = {
  id: "tool.allybook",
  label: "Ally Instruction Book",
  type: "other",
  socket: "rightHand",
  animKey: "harvest",
  gathers: [],
  glyph: "📖",
  awaitingAsset: true,
  description: "Assign allies to harvesting and crafting jobs around camp.",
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
  {
    ...HARVEST_TOOL_BY_ID["tool.hoe"],
    label: "Shovel",
    model: "tools/shovel/shovel.glb",
    awaitingAsset: false,
    description: "Prepare land for crops, and raise or lower the land.",
  },
  { ...HARVEST_TOOL_BY_ID["tool.watering_can"], description: "Water crops and support livestock & cooking." },
  AUTO_COOKER,
  SMELTER,
  ALLY_BOOK,
  { ...HARVEST_TOOL_BY_ID["tool.fishingrod"], description: "Cast into fishing spots to reel in fish." },
  {
    ...HARVEST_TOOL_BY_ID["tool.build_hammer"],
    description: "Build stance — strike placeables and scaffolding.",
  },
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

/**
 * Play HUD harvest strip (screenshot SSOT): hands → knife → pick → hatchet →
 * shovel → watering can. Auto is a stance flag, not a hand mesh.
 */
export const HARVEST_HUD_STRIP: string[] = [
  BARE_HAND_TOOL.id,
  "tool.knife",
  "tool.pickaxe",
  "tool.axe",
  "tool.hoe",
  "tool.watering_can",
];

/** Digit 1–8 harvest actions: equip the matching tool (null = keep current) and swing. */
export interface HarvestQuickAction {
  id: string;
  label: string;
  toolId: string | null;
}

export const HARVEST_QUICK_ACTIONS: HarvestQuickAction[] = [
  { id: "use", label: "Use Tool", toolId: null },
  { id: "chop", label: "Chop", toolId: "tool.axe" },
  { id: "mine", label: "Mine", toolId: "tool.pickaxe" },
  { id: "gather", label: "Gather", toolId: BARE_HAND_TOOL.id },
  { id: "plant", label: "Plant", toolId: "tool.hoe" },
  { id: "water", label: "Water", toolId: "tool.watering_can" },
  { id: "skin", label: "Skin", toolId: "tool.knife" },
  { id: "fish", label: "Fish", toolId: "tool.fishingrod" },
];

/**
 * Kit-embedded combat props hidden in harvest/build so the hand is free for the
 * gather tool. Never hide `*_container` bones — harvest clones parent there.
 */
export function isHarvestHiddenCombatProp(meshName: string): boolean {
  const n = meshName.replace(/\s+/g, "_");
  if (/container/i.test(n)) return false;
  if (/bag|backpack|pouch/i.test(n)) return false;
  return /weapon|shield|quiver|offhand|off_hand|off-hand/i.test(n);
}

/** Nodes a curated-loadout tool gathers (resolves the tool's own gathers list). */
export function loadoutNodesForTool(toolId: string): HarvestNodeKind[] {
  return harvestToolById(toolId)
    .gathers.map((id) => HARVEST_NODE_BY_ID[id])
    .filter((n): n is HarvestNodeKind => Boolean(n));
}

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
  const tool = HARVEST_LOADOUT_BY_ID[toolId] ?? HARVEST_TOOL_BY_ID[toolId] ?? BARE_HAND_TOOL;
  const wanted = GATHER_CLIP_FOR_KEY[tool.animKey] ?? DEFAULT_GATHER_CLIP;
  return (
    clipByName(wanted) ??
    clipByName(DEFAULT_GATHER_CLIP) ??
    LOCOMOTION_ANIMS[0]
  );
}
