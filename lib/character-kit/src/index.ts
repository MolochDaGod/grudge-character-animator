// @workspace/character-kit — framework-agnostic (three only, no React) helpers
// and data for spawning the REAL equipment-driven Toon_RTS character outside the
// viewer. Ported from the character-viewer asset/animation lab; the viewer stays
// the source of truth, so the DATA here (RACE_ASSETS, RACE_GEAR_PRESETS) is a
// documented duplicate — keep it in lockstep with races.ts / meshCatalog.ts.

export {
  setAssetBase,
  setSameOriginPrefixes,
  setAppBasePath,
  getAssetBase,
  resolveAssetUrl,
  assetLoadError,
  probeAssetHost,
  createFbxLoader,
  createGltfLoader,
  createTextureLoader,
} from "./assetBase";

export { BIP_TO_MIXAMO, renameBipToMixamo } from "./bipToMixamo";
export type { ClassFxId, ClassFxHandle } from "./classFx";
export { CLASS_FX, attachClassFx, isClassFxId } from "./classFx";
export { LOCO_NATURAL_SPEED, bakedRelOf, strideTimeScale } from "./locoStride";
export type { HandContainer, HandWeaponSpec } from "./handWeapons";
export { HandWeaponRig } from "./handWeapons";
export { fitWeapon, wrapFitted, FIT_RULES, containerForFamily, familyForWarlordsCategory } from "./weaponFit";
export type { FitFamily, FitResult } from "./weaponFit";
export { loadRaceCharacter } from "./raceCharacters";

export type { RaceId, RaceAsset } from "./raceAssets";
export { RACE_ASSETS, RACE_IDS } from "./raceAssets";

export type { GearPreset, PresetId } from "./gearPresets";
export { RACE_GEAR_PRESETS, PRESET_IDS, getPreset } from "./gearPresets";

export type { AnimPack, LoadoutClips } from "./anims";
export {
  ANIM_PACK_CLIPS,
  TOON_PLAY_PACK_CLIPS,
  TOON_SPELL_CLIPS,
  SPRINT_CLIP,
  asAnimPack,
  playPackClips,
  animPackForFireStance,
  bakedAttackRelForStance,
  bakedClipUrl,
  bakedLocoBandRel,
  resolveBakedLocoBand,
  toRotationOnlyClip,
  loadBakedClip,
} from "./anims";

export {
  LIVE_SHARED,
  bakedCandidates,
  bakedRelFromAnimFile,
  normalizeRel,
} from "./clipFallback";

export { powerOfTenScale, unifySkeletons, findHandBone } from "./skeleton";

export type { LoadedCharacter } from "./loadCharacter";
export {
  loadCharacterModel,
  normalizeCharacterGroup,
  applyGearPreset,
  applyBodyTexture,
  isBodyAtlasMesh,
} from "./loadCharacter";

/** Unity Toon_RTS parity — equipment visibility + race kit runtime */
export type {
  EquipGroup,
  SlotDef,
  EquipLoadout,
  MeshIdApplyResult,
  RacePrefix,
} from "./equipmentManager";
export {
  EquipmentManager,
  SLOT_DEFS,
  WEAPON_SLOTS,
  RACE_PREFIXES,
  meshKey,
  meshMatchesId,
  stripRacePrefix,
  prefixForRace,
  setupEquipment,
} from "./equipmentManager";
export type { RaceKitUrls, LoadedRaceKit } from "./grudge6Runtime";
export {
  raceKitUrls,
  loadRaceKit,
} from "./grudge6Runtime";

/** SINGLE grudge6 deploy SSOT — Foundry / Open / grass must call this only */
export type {
  DeployGrudge6Opts,
  DeployedGrudge6,
  Grudge6Diagnosis,
} from "./deployGrudge6";
export {
  HUMAN_HEIGHT_M,
  HERO_HEIGHT_BAND,
  PLAYER_CAPSULE,
  WARLORDS_PLAY_CONTRACT_VERSION,
  WARLORDS_PLAY_KIT_PATH,
  PLAY_BANNED_URL_FRAGMENTS,
  toonRtsPlayUrl,
  isToonRtsPlayUrl,
  deployGrudge6,
  fleetRaceToKitId,
  classToPresetId,
  presetToAnimPack,
  grudge6ModelCandidates,
  bodyBox,
  measureHeightM,
  fitToHumanHeight,
  groundFeetLocal,
  centerXZOnPelvis,
  applyArtForwardPlusZ,
  reGroundAfterAnimSample,
  applyRaceAtlas,
  diagnoseGrudge6,
  setDeployedGait,
} from "./deployGrudge6";

export type { BakedPrefabLoadResult } from "./loadBakedPrefab";
export { loadBakedPrefab, clipFromBakedPrefab } from "./loadBakedPrefab";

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
  DANCE_DJ_CLIP,
  MELEE_CLIP,
  THROW_CLIP,
  resolveLocoBand,
  KNOCKOUT,
  TRAVERSAL,
  TRAVERSAL_FADE,
  PISTOL,
  pistolClipKey,
  RIFLE,
  rifleClipKey,
  RIFLE_DOWNRANGE_AIM,
  SHOTGUN,
  shotgunClipKey,
  BOW,
  bowClipKey,
  MAGIC,
  magicClipKey,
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

export type { LoadedHeavy, CharacterAnimProfile, MixamoGrudgeLoadOpts } from "./heavyLoad";
export {
  loadHeavy,
  loadMixamoGrudge,
  normalizeHeavy,
  toonifyCharacterMesh,
  loadHeavyClip,
  disposeLoadedCharacter,
  captureMixamorigRest,
  captureSourceRest,
  retargetRacClip,
  makeAdditiveOverlay,
} from "./heavyLoad";

export { loadRacalvin, loadRacalvinClip } from "./racalvinLoad";

export type { RacalvinPack, RacalvinClip } from "./racalvinClips";
export {
  RACALVIN_CLIPS,
  RACALVIN_CLIPS_BY_KEY,
  RACALVIN_LOCO,
  RACALVIN_PISTOL,
  RACALVIN_RIFLE,
  RACALVIN_SPECIAL,
  racalvinClipUrl,
  racalvinLocoClipKey,
  racalvinPistolClipKey,
  racalvinShooterClipKey,
  racalvinStanceIdleKey,
  resolveRacalvinLocoBand,
  racalvinFireOverlayKey,
  racalvinReloadKey,
} from "./racalvinClips";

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
  isRaceCharacterId,
  loadGameCharacter,
} from "./gameCharacters";

export { resolveRigBones } from "./rigBones";
export type { RigBones } from "./rigBones";

export type { AimIkChain } from "./weaponAimIk";
export { applyWeaponAimIk } from "./weaponAimIk";
export { sampleWeaponBarrel } from "./weaponMuzzle";

export type { LocoClips, OneShotOpts } from "./animDirector";
export { AnimationDirector } from "./animDirector";

export {
  lawOfCosinesAngle,
  clampReach,
  solveTwoBoneIk,
  solveTwoBoneIkBlended,
  findBoneBySuffix,
} from "./twoBoneIk";

export type { WeaponGripProfile } from "./weaponGrip";
export { weaponGripProfile, supportIkWeight } from "./weaponGrip";

export { FOOT_IK, type FootIkTune, dampWeight, pelvisDrop } from "./footIkMath";
export { FootIkRig, type GroundRay } from "./footIk";

export type { WeaponDef, WeaponKind, Ballistics } from "./weapons";
export {
  WEAPONS,
  WEAPONS_BY_ID,
  loadWeaponMesh,
  disposeWeaponMesh,
  isFirearmKind,
  weaponStance,
} from "./weapons";

export type { ShakeProfile, WeaponSwaySample } from "./combatFeel";
export type { TargetLockProfile, WeaponTier } from "./targetLock";
export { resolveWeaponTier, targetLockProfileFor, zoneDimsFromArea } from "./targetLock";
export {
  shakeProfileFor,
  sampleWeaponSway,
  gaitTargetWhileAiming,
  baseAimIkStrength,
} from "./combatFeel";
