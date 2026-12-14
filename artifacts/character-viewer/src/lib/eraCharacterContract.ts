/**
 * Era character contract — 4 eras × 4 slots.
 *
 * Each era has its own selection/creation scene with four "+" pedestals.
 * Pipelines: warlords=grudge6, nexus=toon, voxel=voxel, armada=armada.
 *
 * Animation / blend / Spar AI: ONE shared pipeline for every era
 * (`@workspace/game-content` studioAnimBank + animBlendGraph + sparAi +
 * character-kit BlendLayer). Nexus/toon must NOT grow a parallel director.
 *
 * Pages/slugs SSOT: `siteRoutes.ts`
 * Equipment SSOT: `@workspace/character-kit` EquipmentManager (Unity Toon_RTS parity)
 * Prefab learn: `/prefab` · Free create: 4/era · Play: characterId + from=gcs
 */

import { SHARED_ANIM_PIPELINE } from "@workspace/game-content";
import type { GameEra, RenderPipeline } from "./gameEras";
import { ERA_META, ERA_SLOT_COUNT, GAME_ERAS } from "./gameEras";

/** Retire per-era anim forks — all eras bind to this shared contract. */
export const ERA_SHARED_ANIM_PIPELINE = SHARED_ANIM_PIPELINE;

export { ERA_SLOT_COUNT, GAME_ERAS };

export const ERA_WARLORDS_SLOT_COUNT = ERA_SLOT_COUNT;
export const ERA_SLOT_CAPS: Record<GameEra, number> = {
  warlords: ERA_SLOT_COUNT,
  nexus: ERA_SLOT_COUNT,
  voxel: ERA_SLOT_COUNT,
  armada: ERA_SLOT_COUNT,
};

export const ERA_PIPELINE: Record<GameEra, RenderPipeline> = {
  warlords: "grudge6",
  nexus: "toon",
  voxel: "voxel",
  armada: "armada",
};

export const ERA_CHARACTER_PARTS = [
  "id",
  "grudgeCode",
  "name",
  "raceId",
  "classId",
  "gameEra",
  "level",
  "attributes",
  "equipment",
  "inventory",
  "model3d",
  "model3d.baseModelId",
  "model3d.equippedMeshes",
  "model3d.weaponSlots",
  "model3d.skillLoadouts",
  "model3d.attributePoints",
  "model3d.grudgeDisplayId",
  "model3d.renderPipeline",
  "professionLevels",
] as const;

export type EraCharacterPart = (typeof ERA_CHARACTER_PARTS)[number];

export const ERA_WARLORDS_ANIM_PACKS = [
  "sword_shield",
  "longbow",
  "magic",
  "rifle",
  "unarmed",
] as const;

export const ERA_WARLORDS_RACES = [
  "human",
  "barbarian",
  "elf",
  "dwarf",
  "orc",
  "undead",
] as const;

export const ERA_WARLORDS_CLASSES = [
  "warrior",
  "raider",
  "mage",
  "priest",
  "ranger",
  "thief",
  "worge",
  "verduror",
] as const;

export function slotCapForEra(_era: GameEra): number {
  return ERA_SLOT_COUNT;
}

export function productSlotCap(_era: GameEra, _engineMax?: number | null): number {
  return ERA_SLOT_COUNT;
}

export function pipelineForEra(era: GameEra): RenderPipeline {
  return ERA_PIPELINE[era];
}

export const GRUDGEWAR_LOBBY_ROSTER_KEY = "animator.lobby.roster.v1";

export const GRUDGEWAR_REFERENCE = {
  puterApp: "https://puter.com/app/grudgewar",
  surface: "https://grudgewar-toxsuf.puter.site",
  title: "4character page",
  slots: ERA_SLOT_COUNT,
  rosterKey: GRUDGEWAR_LOBBY_ROSTER_KEY,
} as const;

export function eraCharacterChecklist(era: GameEra = "warlords"): string[] {
  const meta = ERA_META[era];
  return [
    `Era scene: ${meta.sceneTitle} · pipeline=${meta.pipeline} · slots=${ERA_SLOT_COUNT}`,
    `List: GET /api/characters?era=${era}`,
    era === "warlords"
      ? "Empty + → Foundry grudge6 modular → Railway POST → enter tutorial/lobby/island/zone"
      : `Empty + → create path for ${meta.pipeline}`,
    "4 scenes total (one per era), 4 pedestals each",
    "Auth: Grudge ID · bag: /api/account/inventory",
    `Anim/blend/Spar: shared (${ERA_SHARED_ANIM_PIPELINE.bank} + ${ERA_SHARED_ANIM_PIPELINE.blend} + ${ERA_SHARED_ANIM_PIPELINE.ai})`,
    era === "warlords"
      ? "Optional: ?create=wcs for AI avatar/cNFT only (not modular play mesh)"
      : "",
  ].filter(Boolean);
}
