// Mapping from a GRUDGE EntitySpec (game-content) to the character-kit build
// inputs (race FBX + gear preset + anim pack). The two domains use DIFFERENT
// race/class vocabularies, so the maps below are the single documented seam.
import {
  RACE_ASSETS,
  getPreset,
  ANIM_PACK_CLIPS,
  SPRINT_CLIP,
  type RaceId,
  type PresetId,
  type GearPreset,
} from "@workspace/character-kit";
import type { ClassId } from "@workspace/game-content";
import { type EntityRaceId, type EntitySpec } from "@workspace/game-content";
import { publicPath } from "./paths";

// EntitySpec race vocabulary -> character-kit RaceId (the FBX/texture catalog).
export const SPEC_RACE_TO_KIT: Record<EntityRaceId, RaceId> = {
  human: "western-kingdoms",
  barbarian: "barbarians",
  dwarf: "dwarves",
  elf: "high-elves",
  orc: "orcs",
  undead: "undead",
};

// EntitySpec class vocabulary -> character-kit gear PresetId. "worge" is the
// animal-form class and has no armoured preset, so it maps to the unarmed body.
export const SPEC_CLASS_TO_PRESET: Record<ClassId, PresetId> = {
  mage: "mage",
  priest: "mage",
  warrior: "warrior",
  raider: "warrior",
  ranger: "ranger",
  thief: "ranger",
  worge: "unarmed",
  verduror: "mage",
};

export interface ResolvedBuild {
  race: RaceId;
  preset: GearPreset;
  /** Body-atlas image path on disk for this race. */
  texturePath: string;
  /** Baked locomotion + attack clips for this preset's anim pack (+ sprint). */
  clipPaths: { name: string; rel: string }[];
}

/** Resolve a race + preset into the concrete build inputs used by the exporter. */
export function resolveBuild(race: RaceId, preset: GearPreset): ResolvedBuild {
  const pack = ANIM_PACK_CLIPS[preset.animPack];
  return {
    race,
    preset,
    texturePath: publicPath(RACE_ASSETS[race].textureUrl),
    clipPaths: [
      { name: "idle", rel: pack.idle },
      { name: "walk", rel: pack.walk },
      { name: "run", rel: pack.run },
      { name: "attack", rel: pack.attack },
      { name: "sprint", rel: SPRINT_CLIP },
    ],
  };
}

/** Resolve a full EntitySpec into build inputs via the documented maps. */
export function resolveBuildFromSpec(spec: EntitySpec): ResolvedBuild {
  const race = SPEC_RACE_TO_KIT[spec.race];
  const presetId = SPEC_CLASS_TO_PRESET[spec.class];
  return resolveBuild(race, getPreset(race, presetId));
}
