/**
 * Era character contract — SSOT for how many heroes + which parts matter per era.
 *
 * Reference product (canonical 4-slot camp lobby):
 *   https://puter.com/app/grudgewar  →  https://grudgewar-toxsuf.puter.site
 *   Title: "4character page" · roster key animator.lobby.roster.v1 · SLOT_COUNT = 4
 *
 * That Puter app is the UX/spec for a Grudge Studio **era roster**:
 *   - Exactly **4 character pedestals** around the camp / altar
 *   - Every slot is a full hero (not a decorative empty card)
 *   - Parts (race, class, mesh/equip, skills, attrs, anim pack) are all gameplay-critical
 *   - Roster is era-scoped and shared via Engine Account DB (Railway), not device-only
 *
 * Era-correct games (Warlords, Foundry, grudgewar, client play) MUST honor this.
 */

import type { GameEra } from "./gameEras";

/** Canonical Warlords / era lobby size (puter.com/app/grudgewar). */
export const ERA_WARLORDS_SLOT_COUNT = 4 as const;

/** Per-era hero slot caps (Engine accounts.eraSlots.max should match). */
export const ERA_SLOT_CAPS: Record<GameEra, number> = {
  warlords: ERA_WARLORDS_SLOT_COUNT,
  nexus: 2,
  armada: 2,
};

/**
 * Full character parts required for era-correct gameplay.
 * Create/save/handoff must carry these through Engine Postgres + model3d.
 */
export const ERA_CHARACTER_PARTS = [
  "id", // UUID primary key (Engine characters.id)
  "grudgeCode", // GRDG-… display stamp
  "name",
  "raceId",
  "classId",
  "gameEra",
  "level",
  "attributes",
  "equipment", // panel item slots
  "inventory", // character-scoped bag (tutorial tools)
  "model3d", // grudge6 mesh SSOT
  "model3d.baseModelId",
  "model3d.equippedMeshes", // body/arms/legs/head/shoulders variants
  "model3d.weaponSlots", // sword/shield/bow/staff …
  "model3d.skillLoadouts",
  "model3d.attributePoints",
  "model3d.grudgeDisplayId",
  "model3d.renderPipeline", // grudge6 for Warlords era
  "professionLevels",
] as const;

export type EraCharacterPart = (typeof ERA_CHARACTER_PARTS)[number];

/** Anim packs that era Warlords heroes may bind (gameplay locomotion/combat). */
export const ERA_WARLORDS_ANIM_PACKS = [
  "sword_shield",
  "longbow",
  "magic",
  "rifle",
  "unarmed",
] as const;

/** Canonical races for Warlords era (grudge6 prefixes). */
export const ERA_WARLORDS_RACES = [
  "human",
  "barbarian",
  "elf",
  "dwarf",
  "orc",
  "undead",
] as const;

/** Canonical combat classes for Warlords era (Foundry + grudgewar + GrudgeWars). */
export const ERA_WARLORDS_CLASSES = ["warrior", "mage", "ranger", "worge"] as const;

export function slotCapForEra(era: GameEra): number {
  return ERA_SLOT_CAPS[era] ?? ERA_WARLORDS_SLOT_COUNT;
}

/**
 * Clamp Engine-reported max to product law.
 * Server may still say warlords.max=5 historically — Foundry/grudgewar UI is **4**.
 */
export function productSlotCap(era: GameEra, engineMax?: number | null): number {
  const product = slotCapForEra(era);
  if (typeof engineMax === "number" && engineMax > 0) {
    return Math.min(product, engineMax);
  }
  return product;
}

/** LocalStorage roster key family used by grudgewar lobby (device cache only — Engine is SSOT). */
export const GRUDGEWAR_LOBBY_ROSTER_KEY = "animator.lobby.roster.v1";

export const GRUDGEWAR_REFERENCE = {
  puterApp: "https://puter.com/app/grudgewar",
  surface: "https://grudgewar-toxsuf.puter.site",
  title: "4character page",
  slots: ERA_WARLORDS_SLOT_COUNT,
  rosterKey: GRUDGEWAR_LOBBY_ROSTER_KEY,
} as const;

/** Quick checklist for agents / smoke docs. */
export function eraCharacterChecklist(era: GameEra = "warlords"): string[] {
  return [
    `Slots: ${slotCapForEra(era)} (reference: puter.com/app/grudgewar)`,
    "Auth: Grudge ID → JWT on Engine Account DB",
    "List: GET /api/characters?era=" + era,
    "Create: POST /api/characters with gameEra + model3d (all parts)",
    "Shared bag: /api/account/inventory (account scope)",
    "Activate: PUT /api/characters/:id/activate { gameEra }",
    "Play: client.grudge-studio.com?characterId=&from=gcs",
    "Never: localStorage-only roster as sole truth",
  ];
}
