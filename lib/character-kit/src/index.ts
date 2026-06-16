// @workspace/character-kit — framework-agnostic (three only, no React) helpers
// and data for spawning the REAL equipment-driven Toon_RTS character outside the
// viewer. Ported from the character-viewer asset/animation lab; the viewer stays
// the source of truth, so the DATA here (RACE_ASSETS, RACE_GEAR_PRESETS) is a
// documented duplicate — keep it in lockstep with races.ts / meshCatalog.ts.

export {
  setAssetBase,
  getAssetBase,
  resolveAssetUrl,
  assetLoadError,
  probeAssetHost,
} from "./assetBase";

export type { RaceId, RaceAsset } from "./raceAssets";
export { RACE_ASSETS, RACE_IDS } from "./raceAssets";

export type { GearPreset, PresetId } from "./gearPresets";
export { RACE_GEAR_PRESETS, PRESET_IDS, getPreset } from "./gearPresets";

export type { AnimPack, LoadoutClips } from "./anims";
export {
  ANIM_PACK_CLIPS,
  SPRINT_CLIP,
  asAnimPack,
  bakedClipUrl,
  toRotationOnlyClip,
  loadBakedClip,
} from "./anims";

export { powerOfTenScale, unifySkeletons, findHandBone } from "./skeleton";

export type { LoadedCharacter } from "./loadCharacter";
export {
  loadCharacterModel,
  normalizeCharacterGroup,
  applyGearPreset,
  applyBodyTexture,
} from "./loadCharacter";

export { loadBodyTexture } from "./texture";

export type { HeavyClip, HeavyPack, LocoSpeed, LocoDir } from "./heavyClips";
export {
  HEAVY_MODEL_URL,
  HEAVY_CLIPS,
  HEAVY_CLIPS_BY_KEY,
  HEAVY_PACK_LABELS,
  heavyClipUrl,
  LOCO,
  locoClipKey,
} from "./heavyClips";

export type { LoadedHeavy } from "./heavyLoad";
export { loadHeavy, normalizeHeavy, loadHeavyClip } from "./heavyLoad";

export {
  lawOfCosinesAngle,
  clampReach,
  solveTwoBoneIk,
  findBoneBySuffix,
} from "./twoBoneIk";

export type { WeaponDef } from "./weapons";
export {
  WEAPONS,
  WEAPONS_BY_ID,
  loadWeaponMesh,
  disposeWeaponMesh,
} from "./weapons";
