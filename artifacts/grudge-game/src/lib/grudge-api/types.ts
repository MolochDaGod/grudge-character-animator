/**
 * Typed shapes for the Grudge Studio ObjectStore API (read-only static JSON).
 *
 * Source of truth: https://molochdagod.github.io/ObjectStore/api/v1/weaponSkills.json
 * No authentication. Schema is stable and updates infrequently (cache ~24h).
 */

export type GrudgeDamageType =
  | "physical"
  | "fire"
  | "shadow"
  | "lightning"
  | "holy"
  | "arcane";

export type GrudgeSlotType = "primary" | "secondary" | "ability" | "ultimate";

export type GrudgeClassId = "Warrior" | "Mage" | "Ranger" | "Worge";

export interface GrudgeWeaponSkill {
  id: string;
  name: string;
  description: string;
  /** Icon path relative to the ObjectStore root, e.g. "/icons/pack/weapons/Sword_01.png". */
  icon: string;
  tier: number;
  damage: number | null;
  cooldown: number | null;
  castTime: number | null;
  range: number | null;
  projectile: string | null;
  /** Usually one of GrudgeDamageType, but kept open for forward-compat. */
  damageType: GrudgeDamageType | (string & {});
  animation: string | null;
  physics: unknown | null;
  effects: string[];
}

export interface GrudgeWeaponSlot {
  type: GrudgeSlotType | (string & {});
  label: string;
  unlockTier: number;
  skills: GrudgeWeaponSkill[];
}

export interface GrudgeWeaponType {
  /** UPPERCASE id, e.g. "SWORD". */
  id: string;
  name: string;
  icon: string;
  classes: string[];
  totalSkills: number;
  slots: GrudgeWeaponSlot[];
}

export interface GrudgeWeaponSkillsDoc {
  version: string;
  generatedAt: string;
  totalWeaponTypes: number;
  totalSkills: number;
  /** class name (Warrior/Mage/Ranger/Worge) → UPPERCASE weapon ids it may wield. */
  classRestrictions: Record<GrudgeClassId, string[]>;
  weaponTypes: GrudgeWeaponType[];
}

/** A weapon skill flattened out of its slot, with the slot context preserved. */
export interface FlatWeaponSkill extends GrudgeWeaponSkill {
  slotType: GrudgeWeaponSlot["type"];
  slotLabel: string;
  unlockTier: number;
}
