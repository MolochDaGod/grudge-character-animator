/**
 * Grudge Studio ObjectStore — typed client + React Query hooks.
 *
 * The single seam between grudge-game and the live Grudge API. UI panels should
 * import from here (never fetch the ObjectStore directly), so caching, typing and
 * icon resolution stay consistent.
 */
export * from "./types";
export {
  GRUDGE_API_BASE,
  grudgeAssetUrl,
  weaponIconCandidates,
  armorIconCandidates,
  fetchWeaponSkills,
  fetchWeapons,
  fetchMasterWeapons,
  fetchSpellRecipes,
  fetchClasses,
  fetchItems,
  fetchArmor,
} from "./client";
export {
  grudgeKeys,
  useGrudgeWeaponSkills,
  useGrudgeWeapons,
  useGrudgeMasterWeapons,
  useGrudgeSpellRecipes,
  useGrudgeClasses,
  useGrudgeItems,
  useGrudgeArmor,
  armorItems,
  armorBySlot,
  armorSlot,
  itemIconUrl,
  GAME_TO_API_WEAPON,
  GRUDGE_CLASS_ORDER,
  findWeaponType,
  weaponTypeForGameType,
  allWeaponTypes,
  isArtifactWeapon,
  flattenWeaponSkills,
  weaponSkillGrid,
  flattenWeapons,
  computeWeaponStats,
  masterWeaponsByCategory,
  masterWeaponLinesByCategory,
  parseWeaponSkills,
  spellsBySchool,
  classList,
  tierForRank,
  type WeaponStatLine,
  type MasterWeaponGroup,
  type MasterWeaponLine,
  type MasterWeaponLineGroup,
  type ParsedWeaponSkill,
} from "./hooks";
