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
  fetchWeaponSkills,
  fetchWeapons,
  fetchClasses,
} from "./client";
export {
  grudgeKeys,
  useGrudgeWeaponSkills,
  useGrudgeWeapons,
  useGrudgeClasses,
  GAME_TO_API_WEAPON,
  GRUDGE_CLASS_ORDER,
  findWeaponType,
  weaponTypeForGameType,
  allWeaponTypes,
  flattenWeaponSkills,
  weaponSkillGrid,
  flattenWeapons,
  computeWeaponStats,
  classList,
  tierForRank,
  type WeaponStatLine,
} from "./hooks";
