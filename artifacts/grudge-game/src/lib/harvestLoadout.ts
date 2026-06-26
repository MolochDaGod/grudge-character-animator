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

// Profession (crafting) hand tools — local additions not in the shared catalog,
// each equipped with a real mesh extracted from the village tools pack. They
// gather no nodes; they're held while working a crafting station.
export const WOODWORKING_TOOL: HarvestToolDef = {
  id: "tool.woodworking",
  label: "Woodworking Tool",
  type: "other",
  socket: "rightHand",
  animKey: "harvest",
  gathers: [],
  model: "tools/saw/saw.glb",
  glyph: "🪚",
  awaitingAsset: false,
  description: "Saw and shape timber into planks and parts at the workbench.",
};

export const ENGINEERING_TOOL: HarvestToolDef = {
  id: "tool.engineering",
  label: "Engineering Tool",
  type: "other",
  socket: "rightHand",
  animKey: "harvest",
  gathers: [],
  model: "tools/hammer/hammer.glb",
  glyph: "🔨",
  awaitingAsset: false,
  description: "Build and repair structures, traps and contraptions.",
};

export const COOKING_TOOL: HarvestToolDef = {
  id: "tool.cooking",
  label: "Cooking Tool",
  type: "other",
  socket: "rightHand",
  animKey: "harvest",
  gathers: [],
  model: "tools/poker/poker.glb",
  glyph: "🍳",
  awaitingAsset: false,
  description: "Tend the cookfire and turn ingredients into meals.",
};

// Ally command "books" that live inside the Ally Instruction Book. Each is a job
// the player can assign to allies/followers around camp. Gameplay wiring (ally AI,
// pathing, combat) lands when the ally system ships — these are the authored
// command set the UI reads today.
export interface AllyInstruction {
  id: string;
  label: string;
  description: string;
}

export const ALLY_INSTRUCTIONS: AllyInstruction[] = [
  {
    id: "ally.harvest_wood",
    label: "Harvest Wood",
    description: "Send the ally to chop trees and stockpile wood at camp.",
  },
  {
    id: "ally.harvest_stone",
    label: "Harvest Stone",
    description: "Send the ally to mine stone and ore from nearby nodes.",
  },
  {
    id: "ally.harvest_plants",
    label: "Harvest Plants",
    description: "Send the ally to gather crops, herbs and fibers.",
  },
  {
    id: "ally.defend_camp",
    label: "Defend Camp",
    description: "Order the ally to guard camp and fight off attackers.",
  },
  {
    id: "ally.adventure",
    label: "Adventure With Me",
    description: "Have the ally follow you and fight at your side on the road.",
  },
  {
    id: "ally.equip_gear",
    label: "Equip and Use Gear",
    description: "Let the ally equip and use the best gear you provide.",
  },
];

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
  { ...HARVEST_TOOL_BY_ID["tool.fishingrod"], description: "Cast into fishing spots to reel in fish." },
  WOODWORKING_TOOL,
  ENGINEERING_TOOL,
  COOKING_TOOL,
  AUTO_COOKER,
  SMELTER,
  ALLY_BOOK,
];

export const HARVEST_LOADOUT_BY_ID: Record<string, HarvestToolDef> = Object.fromEntries(
  HARVEST_LOADOUT.map((t) => [t.id, t]),
);

/** Resolve a curated-loadout tool by id (bare hands when unknown). */
export function harvestToolById(id: string): HarvestToolDef {
  return HARVEST_LOADOUT_BY_ID[id] ?? BARE_HAND_TOOL;
}

// ── Default grip transforms ───────────────────────────────────────────────
// Starting pos/rot(°)/scale used by the harvest tool editor when a tool has no
// authored transform yet. fitToolForHand centers the mesh and scales its longest
// axis to ~1.3 world units; these defaults lay the (typically Y-modeled) handle
// along the hand and nudge the grip toward the palm. WebGL can't be verified in
// the headless sandbox — they are sane starting points the user refines with the
// in-editor gizmo, then saves per tool + pose.
export interface ToolGrip {
  px: number;
  py: number;
  pz: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
}

const IDENTITY_GRIP: ToolGrip = { px: 0, py: 0, pz: 0, rx: 0, ry: 0, rz: 0, scale: 1 };
const BASE_GRIP: ToolGrip = { px: 0.04, py: 0.02, pz: 0, rx: 0, ry: 0, rz: -90, scale: 1 };

export const DEFAULT_TOOL_GRIPS: Record<string, ToolGrip> = {
  "tool.pickaxe": { ...BASE_GRIP },
  "tool.axe": { ...BASE_GRIP },
  "tool.shovel": { ...BASE_GRIP },
  "tool.hoe": { ...BASE_GRIP },
  "tool.sickle": { ...BASE_GRIP, scale: 0.9 },
  "tool.watering_can": { ...BASE_GRIP, rz: 0, scale: 0.8 },
  "tool.fishingrod": { ...BASE_GRIP },
  "tool.woodworking": { ...BASE_GRIP, scale: 0.8 },
  "tool.engineering": { ...BASE_GRIP, rz: -60, scale: 0.7 },
  "tool.cooking": { ...BASE_GRIP, scale: 0.9 },
  "tool.knife": { ...BASE_GRIP, scale: 0.7 },
};

/** Default grip for a tool (identity when none is authored). */
export function defaultGripFor(toolId: string): ToolGrip {
  return DEFAULT_TOOL_GRIPS[toolId] ?? { ...IDENTITY_GRIP };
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
