/**
 * Read-only helpers for browsing SHIELD / TOME off-hand skill trees from the
 * weaponSkills v3.1 feed (shieldTypes, couplingModes).
 */

import type {
  GrudgeCouplingModeDef,
  GrudgeShieldTypeDef,
  GrudgeWeaponSkillsDoc,
  GrudgeWeaponSlot,
  GrudgeWeaponType,
} from "./types";
import { findWeaponType } from "./hooks";
import type { TomeCouplingMode } from "./offhandCoupling";

export const SHIELD_VARIANT_ORDER = [
  "buckler",
  "kite",
  "tower",
  "spiked",
  "magic",
  "relic",
] as const;

export const TOME_MODE_ORDER = ["elemental", "ranged", "heal", "buff"] as const;

export const TYPE_WEAPON_ORDER = [
  "SWORD",
  "AXE",
  "BOW",
  "CROSSBOW",
  "GUN",
  "DAGGER",
  "STAFF",
  "HAMMER",
  "SHIELD",
  "GREATSWORD",
  "GREATAXE",
  "SPEAR",
  "TOME",
  "MACE",
  "WAND",
  "SCYTHE",
] as const;

export function isOffhandModifierWeapon(
  weapon: GrudgeWeaponType | undefined,
): boolean {
  if (!weapon) return false;
  if (weapon.id === "SHIELD" || weapon.id === "TOME") return true;
  return (
    weapon.classification === "offhandModifier" ||
    weapon.classification === "offhandCoupling" ||
    weapon.role === "offhandModifier" ||
    weapon.role === "offhandCoupling"
  );
}

export function isShieldWeapon(weapon: GrudgeWeaponType | undefined): boolean {
  return weapon?.id === "SHIELD";
}

export function isTomeWeapon(weapon: GrudgeWeaponType | undefined): boolean {
  return weapon?.id === "TOME";
}

export function shieldTypeList(
  weapon: GrudgeWeaponType | undefined,
): GrudgeShieldTypeDef[] {
  if (!weapon?.shieldTypes) return [];
  return SHIELD_VARIANT_ORDER.map((id) => weapon.shieldTypes![id]).filter(Boolean);
}

export function tomeModeList(
  weapon: GrudgeWeaponType | undefined,
): GrudgeCouplingModeDef[] {
  if (!weapon?.couplingModes) return [];
  return TOME_MODE_ORDER.map((id) => weapon.couplingModes![id]).filter(Boolean);
}

/** Slots for a shield variant, or [] when missing. */
export function slotsForShieldVariant(
  weapon: GrudgeWeaponType | undefined,
  variant: string,
): GrudgeWeaponSlot[] {
  return weapon?.shieldTypes?.[variant]?.slots ?? [];
}

/** Slots for a tome coupling mode, or [] when missing. */
export function slotsForTomeMode(
  weapon: GrudgeWeaponType | undefined,
  mode: string,
): GrudgeWeaponSlot[] {
  return weapon?.couplingModes?.[mode]?.slots ?? [];
}

/**
 * Effective coupling mode for UI browsing. Nature uses the heal kit (HoT), not
 * the feed's `schoolToMode.nature → buff` map.
 */
export function browseTomeModeForSchool(
  weapon: GrudgeWeaponType | undefined,
  school: string | null,
): TomeCouplingMode {
  if (school === "nature") return "heal";
  const map = weapon?.mechanic?.schoolToMode ?? {};
  if (school && map[school]) return map[school] as TomeCouplingMode;
  return "elemental";
}

/** Ordered TYPE weapons for the spellbook / info browser. */
export function typeWeaponBrowserList(
  doc: GrudgeWeaponSkillsDoc | undefined,
): GrudgeWeaponType[] {
  if (!doc) return [];
  const byId = new Map(
    [...doc.weaponTypes, ...(doc.artifactWeapons ?? [])].map((w) => [
      w.id.toUpperCase(),
      w,
    ]),
  );
  const out: GrudgeWeaponType[] = [];
  for (const id of TYPE_WEAPON_ORDER) {
    const w = byId.get(id);
    if (w) out.push(w);
  }
  return out;
}

export function findTypeWeapon(
  doc: GrudgeWeaponSkillsDoc | undefined,
  id: string,
): GrudgeWeaponType | undefined {
  return findWeaponType(doc, id);
}