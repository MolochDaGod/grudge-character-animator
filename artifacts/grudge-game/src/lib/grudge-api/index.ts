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
  fetchWeaponSkills,
} from "./client";
export {
  grudgeKeys,
  useGrudgeWeaponSkills,
  GAME_TO_API_WEAPON,
  findWeaponType,
  weaponTypeForGameType,
  weaponTypesForClass,
  flattenWeaponSkills,
  weaponSkillGrid,
} from "./hooks";
