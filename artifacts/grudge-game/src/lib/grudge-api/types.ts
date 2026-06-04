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

/* ============================================================================
 * weapons.json — the real weapon catalog (139 items across 25 categories,
 * 8 tiers). Stats are base + per-tier; keys vary by category (damage weapons
 * vs shields with hp/mana), so we keep `stats` an open numeric record.
 * ========================================================================== */

export type GrudgeWeaponStats = Record<string, number>;

export interface GrudgeWeaponItem {
  id: string;
  name: string;
  primaryStat?: string;
  secondaryStat?: string;
  emoji?: string;
  grudgeType?: string;
  lore?: string;
  /** e.g. "1h", "2h". */
  category?: string;
  stats?: GrudgeWeaponStats;
  basicAbility?: string;
  abilities?: string[];
}

export interface GrudgeWeaponCategory {
  iconBase: string;
  iconMax: number;
  items: GrudgeWeaponItem[];
}

export interface GrudgeWeaponsDoc {
  version: string;
  updated: string;
  total: number;
  /** Number of tiers a weapon scales across (currently 8). */
  tiers: number;
  /** Keyed by category, e.g. "swords", "greatswords", "fireStaves", "shields". */
  categories: Record<string, GrudgeWeaponCategory>;
}

/** A weapon item flattened out of its category, with the category key preserved. */
export interface FlatWeaponItem extends GrudgeWeaponItem {
  categoryKey: string;
}

/* ============================================================================
 * classes.json — the real class catalog (warrior/mage/ranger/worge) with
 * starting attributes, allowed weapon/armor types, class abilities, and the
 * shared rank-tier ladder.
 * ========================================================================== */

export interface GrudgeClassAbility {
  id: string;
  name: string;
  grudgeType?: string;
  icon?: string;
  description?: string;
  type?: string;
  damage?: number;
  manaCost?: number;
  staminaCost?: number;
  cooldown?: number;
  target?: string;
  manaGain?: number;
  staminaGain?: number;
  /** ObjectStore-relative icon path, resolve with grudgeAssetUrl(). */
  iconUrl?: string | null;
  sourcePack?: string;
}

export interface GrudgeClassDef {
  id: string;
  name: string;
  icon?: string;
  color?: string;
  description?: string;
  lore?: string;
  startingAttributes: Record<string, number>;
  /** weapon category keys this class may wield, e.g. ["swords","greatswords"]. */
  weaponTypes: string[];
  armorTypes: string[];
  abilities: GrudgeClassAbility[];
}

export interface GrudgeTier {
  minRank: number;
  maxRank: number;
  name: string;
  color: string;
}

export interface GrudgeClassesDoc {
  version: string;
  updated: string;
  total: number;
  grudgeType?: string;
  /** Keyed by lowercase id: "warrior" | "mage" | "ranger" | "worge". */
  classes: Record<string, GrudgeClassDef>;
  tiers: GrudgeTier[];
}
