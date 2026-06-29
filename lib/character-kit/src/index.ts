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
  ROLL_CLIP,
  MELEE_CLIP,
  TRAVERSAL,
  PISTOL,
  pistolClipKey,
  RIFLE,
  rifleClipKey,
  RIFLE_DOWNRANGE_AIM,
  SHOTGUN,
  shotgunClipKey,
  BOW,
  bowClipKey,
  RIFLE_FIRE_OVERLAY,
  PISTOL_FIRE_OVERLAY,
  SHOTGUN_FIRE_OVERLAY,
  BOW_RECOIL_OVERLAY,
  STANCE_AIM_IDLE,
  fireOverlayFor,
  reloadKeyFor,
  stanceLocoKey,
  stanceIdleKey,
} from "./heavyClips";
export type { FireStance } from "./heavyClips";

export type { LoadedHeavy } from "./heavyLoad";
export {
  loadHeavy,
  normalizeHeavy,
  loadHeavyClip,
  disposeLoadedCharacter,
  captureMixamorigRest,
  captureSourceRest,
  retargetRacClip,
  makeAdditiveOverlay,
} from "./heavyLoad";

export type { SoldierColor, SoldierSkin } from "./soldiers";
export {
  SOLDIER_MODEL_URL,
  SOLDIER_SKINS,
  SOLDIER_SKINS_BY_ID,
  loadSoldier,
} from "./soldiers";

export type { GameCharacter, GameCharacterKind } from "./gameCharacters";
export {
  GAME_CHARACTERS,
  GAME_CHARACTERS_BY_ID,
  loadGameCharacter,
} from "./gameCharacters";

export {
  lawOfCosinesAngle,
  clampReach,
  solveTwoBoneIk,
  findBoneBySuffix,
} from "./twoBoneIk";

export type {
  HeadKind,
  BodyCoverage,
  CustomizationSlot,
  HeadProfile,
  BodyProfile,
} from "./customizationClassify";
export {
  classifyHeadLabel,
  classifyBodyLabel,
  meshSlotFromName,
  HEAD_KIND_LABELS,
  HEAD_PROFILE_OVERRIDES,
} from "./customizationClassify";

export type { ActiveCustomization } from "./resolveCustomization";
export {
  headProfilesForRace,
  bodyProfilesForRace,
  getHeadProfile,
  getBodyProfile,
  isHeadMesh,
  getActiveHeadFromHidden,
  getActiveHeadFromVisible,
  getActiveBodyFromHidden,
  getActiveBodyFromVisible,
  listVisibleMeshes,
  resolveActiveCustomization,
  resolveActiveCustomizationFromVisible,
  pickInclusiveMeshDefaults,
  groupHeadsByKind,
  meshIdsForSlot,
} from "./resolveCustomization";
export type { InclusiveMeshDefaults } from "./resolveCustomization";

export type { WeaponDef, WeaponKind, Ballistics } from "./weapons";
export {
  WEAPONS,
  WEAPONS_BY_ID,
  loadWeaponMesh,
  disposeWeaponMesh,
  isFirearmKind,
  weaponStance,
} from "./weapons";
