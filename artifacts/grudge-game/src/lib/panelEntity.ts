/* ============================================================================
 * Panel entity resolver — production truth for /game/panel.
 *
 * Player hero: character API + panelStore (Lv.1–20). Field units: static roster
 * templates (Lv.1–100). Never show mock Lv.42 heroes on the character sheet.
 * ========================================================================== */

import { RACE_ASSETS, type RaceId } from "@workspace/character-kit";
import {
  CLASS_BY_ID,
  clampCharacterLevel,
  clampUnitLevel,
  CHARACTER_MAX_LEVEL,
  UNIT_MAX_LEVEL,
  type ClassId,
  type EntityLevelKind,
} from "@workspace/game-content";
import type { CharacterRecord } from "@/lib/characterTruth";
import { kitRaceFromApi } from "@/lib/characterTruth";
import {
  DEFAULT_PLAYER_ATTRS,
  UNIT_ENTITIES,
  type PanelEntityTemplate,
} from "@/pages/PanelData";

export interface ResolvedPanelEntity {
  id: string;
  name: string;
  level: number;
  maxLevel: number;
  kind: EntityLevelKind;
  class: string;
  classId: ClassId;
  race: string;
  faction?: string;
  type: "player" | "ally" | "enemy";
  equippedWeapon?: string;
  hp: [number, number];
  mp: [number, number];
  sp: [number, number];
  attrPoints: Record<string, number>;
  gold: number;
}

const CLASS_NAME_TO_ID: Record<string, ClassId> = {
  Warrior: "warrior",
  Mage: "mage",
  Ranger: "ranger",
  Worge: "worge",
  Beast: "worge",
};

function raceLabel(raceId: RaceId): string {
  return RACE_ASSETS[raceId]?.name ?? raceId;
}

function poolsFromStats(stats: Record<string, number>): {
  hp: [number, number];
  mp: [number, number];
  sp: [number, number];
} {
  const hpMax = Math.max(1, Math.round(stats.health ?? 120));
  const mpMax = Math.max(0, Math.round(stats.mana ?? 50));
  const spMax = Math.max(1, Math.round(stats.stamina ?? 100));
  return {
    hp: [hpMax, hpMax],
    mp: [mpMax, mpMax],
    sp: [spMax, spMax],
  };
}

function resolvePlayer(
  template: PanelEntityTemplate,
  playerLevel: number,
  character: CharacterRecord | null,
  attrPoints: Record<string, number>,
  derivedStats: Record<string, number>,
): ResolvedPanelEntity {
  const level = clampCharacterLevel(playerLevel);
  const raceKit = character ? kitRaceFromApi(character.raceId) : null;
  const classId = (character?.classId as ClassId) ?? template.classId;
  const cls = CLASS_BY_ID[classId] ?? CLASS_BY_ID.warrior;
  const pools = poolsFromStats(derivedStats);

  return {
    id: template.id,
    name: character?.name ?? template.name,
    level,
    maxLevel: CHARACTER_MAX_LEVEL,
    kind: "character",
    class: cls.name,
    classId,
    race: raceKit ? raceLabel(raceKit) : template.race,
    faction: template.faction,
    type: "player",
    equippedWeapon: template.equippedWeapon,
    ...pools,
    attrPoints,
    gold: 0,
  };
}

function resolveUnit(template: PanelEntityTemplate): ResolvedPanelEntity {
  const level = clampUnitLevel(template.level);
  const classId = template.classId ?? CLASS_NAME_TO_ID[template.class] ?? "warrior";
  const cls = CLASS_BY_ID[classId] ?? CLASS_BY_ID.warrior;
  const hpMax = Math.max(1, Math.round(template.hpMax ?? 100));
  const mpMax = Math.max(0, Math.round(template.mpMax ?? 50));
  const spMax = Math.max(1, Math.round(template.spMax ?? 100));

  return {
    id: template.id,
    name: template.name,
    level,
    maxLevel: UNIT_MAX_LEVEL,
    kind: "unit",
    class: cls.name,
    classId,
    race: template.race,
    faction: template.faction,
    type: template.type,
    equippedWeapon: template.equippedWeapon,
    hp: [Math.min(template.hpCurrent ?? hpMax, hpMax), hpMax],
    mp: [Math.min(template.mpCurrent ?? mpMax, mpMax), mpMax],
    sp: [Math.min(template.spCurrent ?? spMax, spMax), spMax],
    attrPoints: { ...template.attrPoints },
    gold: template.gold ?? 0,
  };
}

export function resolvePanelEntity(
  entityId: string,
  opts: {
    playerLevel: number;
    character: CharacterRecord | null;
    attrPoints: Record<string, number>;
    derivedStats: Record<string, number>;
  },
): ResolvedPanelEntity {
  if (entityId === "player") {
    return resolvePlayer(
      UNIT_ENTITIES.player,
      opts.playerLevel,
      opts.character,
      opts.attrPoints,
      opts.derivedStats,
    );
  }

  const template = UNIT_ENTITIES[entityId];
  if (template) return resolveUnit(template);

  return resolvePlayer(
    UNIT_ENTITIES.player,
    opts.playerLevel,
    opts.character,
    opts.attrPoints,
    opts.derivedStats,
  );
}

export function defaultAttrPointsForEntity(
  entityId: string,
  classId: ClassId,
): Record<string, number> {
  if (entityId === "player") {
    return { ...(DEFAULT_PLAYER_ATTRS[classId] ?? DEFAULT_PLAYER_ATTRS.warrior) };
  }
  const t = UNIT_ENTITIES[entityId];
  return t ? { ...t.attrPoints } : { ...(DEFAULT_PLAYER_ATTRS.warrior) };
}

export function entityLevelKind(entityId: string): EntityLevelKind {
  return entityId === "player" ? "character" : "unit";
}