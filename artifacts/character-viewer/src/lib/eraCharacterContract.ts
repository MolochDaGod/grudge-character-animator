/**
 * Era character contract — slots + pipelines for production.
 *
 * | Era      | Pipeline | Slots | Source of heroes                    |
 * |----------|----------|-------|-------------------------------------|
 * | warlords | grudge6  | 4     | Foundry (this app) + grudgewar camp |
 * | nexus    | toon     | 12    | Toon RTS 12 characters we made      |
 * | voxel    | voxel    | 4     | Voxel / Explorer TVS                |
 * | armada   | —        | 0     | No characters                       |
 *
 * Warlords camp reference: https://puter.com/app/grudgewar
 */

import type { GameEra, RenderPipeline } from "./gameEras";
import { ERA_META } from "./gameEras";

export const ERA_WARLORDS_SLOT_COUNT = 4 as const;
export const ERA_NEXUS_TOON_SLOT_COUNT = 12 as const;
export const ERA_VOXEL_SLOT_COUNT = 4 as const;
export const ERA_ARMADA_SLOT_COUNT = 0 as const;

/** Per-era hero slot caps (must match Engine accounts.eraSlots). */
export const ERA_SLOT_CAPS: Record<GameEra, number> = {
  warlords: ERA_WARLORDS_SLOT_COUNT,
  nexus: ERA_NEXUS_TOON_SLOT_COUNT,
  voxel: ERA_VOXEL_SLOT_COUNT,
  armada: ERA_ARMADA_SLOT_COUNT,
};

/** Pipeline lock — server also forces this on POST /api/characters. */
export const ERA_PIPELINE: Record<GameEra, RenderPipeline> = {
  warlords: "grudge6",
  nexus: "toon",
  voxel: "voxel",
  armada: "armada_ship",
};

/**
 * Full character parts for Warlords grudge6 (Foundry save).
 * Nexus/voxel use subset + pipeline-specific mesh fields.
 */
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

export const ERA_WARLORDS_CLASSES = ["warrior", "mage", "ranger", "worge"] as const;

/**
 * Nexus Toon 12 — placeholder IDs for the 12 Toon RTS heroes.
 * Wire concrete asset keys as they land on CDN; count is product law.
 */
export const NEXUS_TOON_CHARACTER_IDS = [
  "toon_01",
  "toon_02",
  "toon_03",
  "toon_04",
  "toon_05",
  "toon_06",
  "toon_07",
  "toon_08",
  "toon_09",
  "toon_10",
  "toon_11",
  "toon_12",
] as const;

export function slotCapForEra(era: GameEra): number {
  return ERA_SLOT_CAPS[era] ?? 0;
}

export function productSlotCap(era: GameEra, engineMax?: number | null): number {
  const product = slotCapForEra(era);
  if (product <= 0) return 0;
  if (typeof engineMax === "number" && engineMax >= 0) {
    // Prefer product law when engine still has legacy higher max
    return Math.min(product, engineMax > 0 ? Math.min(product, engineMax) : product);
  }
  return product;
}

export function pipelineForEra(era: GameEra): RenderPipeline {
  return ERA_PIPELINE[era];
}

export const GRUDGEWAR_LOBBY_ROSTER_KEY = "animator.lobby.roster.v1";

export const GRUDGEWAR_REFERENCE = {
  puterApp: "https://puter.com/app/grudgewar",
  surface: "https://grudgewar-toxsuf.puter.site",
  title: "4character page",
  slots: ERA_WARLORDS_SLOT_COUNT,
  rosterKey: GRUDGEWAR_LOBBY_ROSTER_KEY,
} as const;

export function eraCharacterChecklist(era: GameEra = "warlords"): string[] {
  const meta = ERA_META[era];
  return [
    `Era: ${meta.shortLabel} · pipeline=${meta.pipeline} · slots=${meta.slotCount}`,
    meta.charactersEnabled
      ? `List: GET /api/characters?era=${era}`
      : "No character roster (armada)",
    era === "warlords"
      ? "Create: Foundry /foundry → grudge6 model3d"
      : era === "nexus"
        ? "Roster: Toon 12 (select/link — not grudge6 Foundry mesh)"
        : era === "voxel"
          ? "Roster: voxel TVS / Explorer create path"
          : "Create blocked",
    "Auth: Grudge ID → Engine Account DB",
    "Shared bag: /api/account/inventory",
  ];
}
