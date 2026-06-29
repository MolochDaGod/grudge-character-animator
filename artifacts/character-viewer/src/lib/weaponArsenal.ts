import type { WeaponDef, WeaponType } from "../types/weapons";
import { WEAPON_REGISTRY, WEAPON_TYPE_LABELS } from "../types/weapons";

export type ArsenalMode = "internal" | "dropin";

/** In-FBX mesh weapons (cloned from the character model). */
export function isInternalWeapon(w: WeaponDef): boolean {
  return Boolean(w.meshId) && !w.file;
}

/** Standalone equipment FBX/GLB dropped into public/assets/.../equipment/. */
export function isDropinWeapon(w: WeaponDef): boolean {
  return Boolean(w.file);
}

export function weaponsForRace(raceId: string): WeaponDef[] {
  return WEAPON_REGISTRY.filter((w) => !w.races || w.races.includes(raceId));
}

export function arsenalWeapons(raceId: string, mode: ArsenalMode): WeaponDef[] {
  const race = weaponsForRace(raceId);
  return mode === "internal"
    ? race.filter(isInternalWeapon)
    : race.filter(isDropinWeapon);
}

export const ARSENAL_FILTER_TYPES: WeaponType[] = [
  "axe",
  "sword",
  "hammer",
  "mace",
  "staff",
  "bow",
  "spear",
  "shield",
  "pick",
];

export function typesPresent(weapons: WeaponDef[]): WeaponType[] {
  const set = new Set<WeaponType>();
  for (const w of weapons) set.add(w.type);
  return ARSENAL_FILTER_TYPES.filter((t) => set.has(t));
}

export function labelForType(type: WeaponType): string {
  return WEAPON_TYPE_LABELS[type] ?? type;
}