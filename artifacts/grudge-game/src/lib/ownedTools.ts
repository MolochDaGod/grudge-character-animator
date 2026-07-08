import { BARE_HAND_TOOL, type HarvestToolDef } from "@workspace/game-content";
import { HARVEST_LOADOUT, HARVEST_LOADOUT_BY_ID } from "@/lib/harvestLoadout";

/** Tools every player starts with — bare hands always available. */
export const ALWAYS_OWNED_TOOL_IDS = [BARE_HAND_TOOL.id] as const;

/** Dev / tutorial starter kit (one-time acquire semantics — kept after first grant). */
export const STARTER_ACQUIRED_TOOL_IDS = [
  "tool.pickaxe",
  "tool.axe",
  "tool.hoe",
  "tool.watering_can",
] as const;

export function normalizeOwnedToolIds(ids: string[]): string[] {
  const set = new Set<string>(ALWAYS_OWNED_TOOL_IDS);
  for (const id of ids) {
    if (HARVEST_LOADOUT_BY_ID[id]) set.add(id);
  }
  return [...set];
}

export function ownedToolsFromIds(ids: string[]): HarvestToolDef[] {
  return normalizeOwnedToolIds(ids)
    .map((id) => HARVEST_LOADOUT_BY_ID[id])
    .filter((t): t is HarvestToolDef => Boolean(t));
}

export function isToolOwned(ownedIds: string[], toolId: string): boolean {
  return normalizeOwnedToolIds(ownedIds).includes(toolId);
}

/** One-time acquire — returns the new list (unchanged if already owned). */
export function acquireToolId(ownedIds: string[], toolId: string): string[] {
  if (!HARVEST_LOADOUT_BY_ID[toolId]) return normalizeOwnedToolIds(ownedIds);
  return normalizeOwnedToolIds([...ownedIds, toolId]);
}

export const HARVEST_HOTBAR_SLOT_COUNT = 8;
export const HARVEST_HOTKEYS = ["1", "2", "3", "4", "5", "6", "7", "8"] as const;