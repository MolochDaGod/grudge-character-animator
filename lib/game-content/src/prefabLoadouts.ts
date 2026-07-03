import type { ApiWeaponId } from "./apiWeaponMatrix";

export function prefabLoadout(_prefab: { id: string }): { apiWeapon: ApiWeaponId | null } {
  return { apiWeapon: null };
}