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

/**
 * Per-skill prefab wiring (model / VFX / impact / animation clip / sound /
 * camera-shake refs). Added in weaponSkills v3 — every ref is currently
 * nullable while the studio authors them; this is the seam the in-world combat
 * VFX system reads from. Kept open (string|null) for forward-compat.
 */
export interface GrudgeSkillPrefab {
  modelRef: string | null;
  vfxRef: string | null;
  impactRef: string | null;
  animationClip: string | null;
  soundRef: string | null;
  cameraShake: string | null;
}

export interface GrudgeWeaponSkill {
  /** Stable studio uuid (weaponSkills v3+). */
  uuid?: string;
  id: string;
  name: string;
  description: string;
  /** Icon path relative to the ObjectStore root, e.g. "/icons/pack/weapons/Sword_01.png". */
  icon: string;
  /** Authored source icon before any studio override (weaponSkills v3+). */
  originalIcon?: string;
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
  /** Prefab/VFX wiring (weaponSkills v3+); may be absent on older feeds. */
  prefab?: GrudgeSkillPrefab | null;
}

export interface GrudgeWeaponSlot {
  type: GrudgeSlotType | (string & {});
  label: string;
  unlockTier: number;
  skills: GrudgeWeaponSkill[];
}

/** Off-hand modifier mechanic metadata (weaponSkills v3.1+ SHIELD / TOME). */
export interface GrudgeOffhandMechanic {
  description?: string;
  requiresBlock?: boolean;
  requiresOneHandMainhand?: boolean;
  doesNotAffectSlot4?: boolean;
  affectedSlots?: string[];
  shieldTypes?: string[];
  couplingModes?: string[];
  schoolToMode?: Record<string, string>;
  validMainhands?: string[];
}

export interface GrudgeShieldTypeDef {
  id: string;
  name: string;
  icon?: string;
  slots?: GrudgeWeaponSlot[];
}

export interface GrudgeCouplingModeDef {
  id: string;
  name: string;
  description?: string;
  schools?: string[];
  slots?: GrudgeWeaponSlot[];
}

export interface GrudgeWeaponType {
  /** UPPERCASE id, e.g. "SWORD". */
  id: string;
  name: string;
  icon: string;
  classes: string[];
  /** "standard" | "artifact" | "offhandModifier" | "offhandCoupling" (v3.1+). */
  classification?: string;
  role?: string;
  mechanic?: GrudgeOffhandMechanic;
  /** SHIELD — per shield-type skill trees (v3.1+). */
  shieldTypes?: Record<string, GrudgeShieldTypeDef>;
  /** TOME — per coupling-mode skill trees (v3.1+). */
  couplingModes?: Record<string, GrudgeCouplingModeDef>;
  totalSkills: number;
  slots: GrudgeWeaponSlot[];
}

/**
 * Artifact weapon (weaponSkills v3+ `artifactWeapons[]`). Structurally a weapon
 * type (same slots/skills) but level-scaled instead of tiered: `tierSystem` is
 * false and `levelSystem` describes the 1..max scaling band.
 */
export interface GrudgeArtifactWeapon extends GrudgeWeaponType {
  tierSystem?: boolean;
  levelSystem?: {
    min: number;
    max: number;
    scaleFactor: number;
  };
}

export interface GrudgeWeaponSkillsDoc {
  version: string;
  /** v3 renamed `generatedAt` → `generated`; keep both for forward/back-compat. */
  generated?: string;
  generatedAt?: string;
  totalWeaponTypes: number;
  /** Number of artifact weapon types (v3+). */
  totalArtifactTypes?: number;
  totalSkills: number;
  /** class name (Warrior/Mage/Ranger/Worge) → UPPERCASE weapon ids it may wield. */
  classRestrictions: Record<GrudgeClassId, string[]>;
  weaponTypes: GrudgeWeaponType[];
  /** Artifact weapons (e.g. SCYTHE) — separate from the standard roster (v3+). */
  artifactWeapons?: GrudgeArtifactWeapon[];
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
  /** ObjectStore-relative per-item icon path (not always hosted; resolve with grudgeAssetUrl). */
  spritePath?: string;
}

export interface GrudgeWeaponCategory {
  /** Icon family name for this category, e.g. "Sword", "staff", "shield". */
  iconBase: string;
  /** Highest icon index claimed for this family (icons/weapons/<iconBase>_<n>.png, 1..iconMax). */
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
  /** Icon family copied from the parent category (for icon URL resolution). */
  iconBase: string;
  /** Max icon index copied from the parent category. */
  iconMax: number;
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

/* ============================================================================
 * master-weapons.json — the canonical named-weapon roster shown on the Grudge
 * Studio WEAPON_SKILLS page. Each weapon belongs to a `category` (swords,
 * axes1h, …), carries its own per-item `iconUrl`, stats, and a skill loadout
 * (signature / abilities / passives, authored as "Name (effect)" strings).
 * ========================================================================== */

export interface GrudgeMasterWeapon {
  uuid: string;
  baseUuid: string;
  name: string;
  baseName: string;
  /** Category key, e.g. "swords", "greataxes", "fireStaves", "shields". */
  category: string;
  type: string;
  subCategory: string;
  tier: number;
  tierLabel: string;
  tierColor: string;
  /** ObjectStore-relative per-item icon path, resolve with grudgeAssetUrl(). */
  iconUrl: string;
  description: string;
  stats: GrudgeWeaponStats;
  craftedBy: string;
  recipeUuid: string | null;
  source: string;
  /** Skill loadout authored as "Name (effect)" strings. */
  abilities: string[];
  signature?: string | null;
  passives?: string[];
  primaryStat?: string;
  secondaryStat?: string;
  lore?: string;
}

export interface GrudgeMasterWeaponsDoc {
  version: string;
  generated: string;
  total: number;
  totalWeapons?: number;
  items: GrudgeMasterWeapon[];
}

/* ============================================================================
 * master-spellRecipes.json — the Arcane Staff "Spellcraft" system: spell
 * recipes grouped by magic school (fire/frost/holy/lightning/nature/shadow).
 * ========================================================================== */

export type GrudgeSpellSchool =
  | "fire"
  | "frost"
  | "holy"
  | "lightning"
  | "nature"
  | "shadow";

export interface GrudgeSpellMaterial {
  name: string;
  quantity: number;
}

export interface GrudgeSpellRecipe {
  uuid: string;
  id: string;
  name: string;
  school: GrudgeSpellSchool | (string & {});
  /** ObjectStore-relative icon path, resolve with grudgeAssetUrl(). */
  icon: string;
  description: string;
  /** Negative damage = a heal. */
  damage: number;
  cooldown: number;
  castTime: number;
  range: number;
  damageType: GrudgeDamageType | (string & {});
  effects: string[];
  spellwrightLevel?: number;
  materials?: GrudgeSpellMaterial[];
  prefab?: unknown;
}

export interface GrudgeSpellRecipesDoc {
  version: string;
  generated: string;
  description?: string;
  totalRecipes: number;
  schools: string[];
  recipes: GrudgeSpellRecipe[];
}

/* ============================================================================
 * master-items.json — the canonical combined item database (weapons + armor +
 * consumables) that backs the Grudge Studio item browser. Each item carries a
 * real per-item `iconUrl` PNG, so it's the single source of truth for item art.
 * ========================================================================== */

export interface GrudgeItem {
  uuid: string;
  baseUuid?: string;
  name: string;
  baseName?: string;
  id?: string;
  category: string;
  type: "weapon" | "armor" | "consumable" | "food" | "potion" | "tool" | (string & {});
  subCategory?: string;
  weaponType?: string;
  tier: number;
  tierLabel?: string;
  tierColor?: string;
  /** Real per-item icon path (absolute or ObjectStore-relative); resolve with grudgeAssetUrl(). */
  iconUrl: string;
  description?: string;
  runtimePrefab?: boolean;
  prefabSource?: string;
  stats?: {
    damage?: number;
    speed?: number;
    combo?: number;
    crit?: number;
    block?: number;
    defense?: number;
  };
}

export interface GrudgeItemsDoc {
  version: string;
  generated: string;
  description?: string;
  totalItems: number;
  items: GrudgeItem[];
}

/* ============================================================================
 * armor.json — the equipment/armor catalog (168 pieces × 4 materials × 9 slots).
 * This is the source of truth for the *shoulder* (Shoulder Guard) slot and every
 * other armour slot. Each slot carries a flat icon family (`iconBase` +
 * `iconFolder` + `maxIcons`); resolve icons via {@link armorIconCandidates}.
 * NOTE: the per-item `spritePath`s point at CDN subfolders that currently 404 —
 * always resolve armour art through the slot icon family, never the spritePath.
 * ========================================================================== */

export type GrudgeArmorType =
  | "Helm"
  | "Shoulder"
  | "Chest"
  | "Hands"
  | "Feet"
  | "Legs"
  | "Ring"
  | "Necklace"
  | "Relic"
  | "Offhand"
  | (string & {});

export interface GrudgeArmorStats {
  hpBase: number;
  hpPerTier: number;
  manaBase: number;
  manaPerTier: number;
  critBase: number;
  critPerTier: number;
  blockBase: number;
  blockPerTier: number;
  defenseBase: number;
  defensePerTier: number;
}

export interface GrudgeArmorItem {
  id: string;
  name: string;
  type: GrudgeArmorType;
  material: string;
  lore: string;
  emoji: string;
  grudgeType: string;
  stats: GrudgeArmorStats;
  passive: string;
  attribute: string;
  effect: string;
  proc: string;
  setBonus: string;
  /** Per-item sprite path — currently 404s on the CDN (resolve via the slot). */
  spritePath?: string;
}

export interface GrudgeArmorMaterial {
  name: string;
  description: string;
  primaryAttribute: string;
  count: number;
  items: GrudgeArmorItem[];
}

/** Flat icon family for a slot, e.g. shoulder → icons/armor/Shoulder_01.png. */
export interface GrudgeArmorSlotDef {
  name: string;
  iconBase: string;
  iconFolder: string;
  maxIcons: number;
}

export interface GrudgeArmorTierColor {
  name: string;
  color: string;
}

export interface GrudgeArmorSetDescription {
  theme: string;
  colors: string[];
  description: string;
}

export interface GrudgeArmorDoc {
  version: string;
  updated: string;
  total: number;
  /** Set names, e.g. ["Bloodfeud", "Wraithfang", …]. */
  sets: string[];
  /** Armour items grouped by material (cloth/leather/metal/gem). */
  materials: Record<string, GrudgeArmorMaterial>;
  /** Per-slot icon families (helm, shoulder, chest, …). */
  slots: Record<string, GrudgeArmorSlotDef>;
  tiers: number;
  tierColors?: Record<string, GrudgeArmorTierColor>;
  setDescriptions?: Record<string, GrudgeArmorSetDescription>;
}
