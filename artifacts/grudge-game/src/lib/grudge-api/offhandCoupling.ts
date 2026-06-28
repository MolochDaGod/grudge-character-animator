/**
 * Off-hand SHIELD / TOME coupling — while blocking (hold F), replaces hotbar
 * slots 2 & 3 on one-handed mainhands with live feed skills:
 *
 *   SHIELD — 6 shield types, each with its own secondary + ability on slots 2 & 3.
 *   TOME   — school picks the coupling kit. Two books per school (tome + grimoire)
 *            map to skills[0] vs skills[1] in each slot — NOT skill-tier numbers.
 *            Nature overrides the feed's `nature → buff` map: nature is HoT healing
 *            that stacks (Rejuvenate / Growth), not Protective Ward buffs.
 *
 * Slot mapping (1-based hotbar, only while `blocking`):
 *   slot 2 ← off-hand secondary skill
 *   slot 3 ← off-hand ability skill
 */

import type {
  FlatWeaponSkill,
  GrudgeWeaponSkill,
  GrudgeWeaponSkillsDoc,
  GrudgeWeaponSlot,
} from "./types";
import { inferWeaponTypeId } from "@/lib/equipmentSlots";

function modifierWeapon(doc: GrudgeWeaponSkillsDoc, id: "SHIELD" | "TOME"): ModifierWeapon | undefined {
  const up = id.toUpperCase();
  const hit =
    doc.weaponTypes.find((w) => w.id.toUpperCase() === up) ??
    doc.artifactWeapons?.find((w) => w.id.toUpperCase() === up);
  return hit as ModifierWeapon | undefined;
}

export type GearItemRef = { name?: string; path?: string } | null | undefined;

/** Mainhands that can pair with an off-hand shield or tome (per feed). */
export const ONE_HAND_MAINHANDS = new Set([
  "SWORD",
  "AXE",
  "DAGGER",
  "HAMMER",
  "MACE",
  "GUN",
  "WAND",
]);

const SHIELD_VARIANTS = ["buckler", "kite", "tower", "spiked", "magic", "relic"] as const;
export type ShieldVariant = (typeof SHIELD_VARIANTS)[number];

const TOME_MODES = ["elemental", "ranged", "heal", "buff"] as const;
export type TomeCouplingMode = (typeof TOME_MODES)[number];

export type TomeSchool =
  | "fire"
  | "frost"
  | "lightning"
  | "nature"
  | "holy"
  | "arcane"
  | "shadow";

type OffhandModifierKind = "shield" | "tome";

interface ModifierWeapon {
  id: string;
  shieldTypes?: Record<string, { slots?: GrudgeWeaponSlot[] }>;
  couplingModes?: Record<string, { slots?: GrudgeWeaponSlot[] }>;
  mechanic?: {
    schoolToMode?: Record<string, TomeCouplingMode | string>;
    validMainhands?: string[];
  };
}

function haystack(item: GearItemRef): string {
  if (!item) return "";
  return `${item.name ?? ""} ${item.path ?? ""}`.toLowerCase();
}

export function isOneHandMainhand(apiId: string | null | undefined): boolean {
  if (!apiId) return false;
  return ONE_HAND_MAINHANDS.has(apiId.toUpperCase());
}

/** Off-hand gear classified as SHIELD or TOME (not the main-hand weapon type). */
export function offhandModifierKind(item: GearItemRef): OffhandModifierKind | null {
  const id = inferWeaponTypeId(item);
  if (id === "SHIELD") return "shield";
  if (id === "TOME") return "tome";
  return null;
}

export function inferShieldVariant(item: GearItemRef): ShieldVariant {
  const h = haystack(item);
  if (/relic|dragon|titan|aegis/.test(h)) return "relic";
  if (/magic|arcane|enchant|ward/.test(h)) return "magic";
  if (/tower|wall|fortress|bulwark|plate/.test(h)) return "tower";
  if (/spike|spiked|thorn|barb/.test(h)) return "spiked";
  if (/kite|heater|round/.test(h)) return "kite";
  return "buckler";
}

/** Magic school carried by a tome. */
export function inferTomeSchool(item: GearItemRef): TomeSchool | null {
  const h = haystack(item);
  if (/nature|verdant|growth|vine|root|thorn|bloom|jade|grove/.test(h)) return "nature";
  if (/holy|light|divine|sun|radiant|grace/.test(h)) return "holy";
  if (/arcane|void|cosmic|ethereal/.test(h)) return "arcane";
  if (/shadow|dark|umbral/.test(h)) return "shadow";
  if (/frost|ice|winter|glacier|frozen/.test(h)) return "frost";
  if (/lightning|storm|thunder/.test(h)) return "lightning";
  if (/fire|flame|ember|inferno|crimson|blaze/.test(h)) return "fire";
  return null;
}

/**
 * Which of the two books per magical class: 0 = tome, 1 = grimoire.
 * Picks skills[0] vs skills[1] in each coupled slot — not skill.tier.
 */
export function inferTomeBookIndex(item: GearItemRef): 0 | 1 {
  const h = haystack(item);
  if (/grimoire|wrath|growthwrath|blazewrath|icewrath|gracewrath|shadowwrath/.test(h)) {
    return 1;
  }
  return 0;
}

/** @deprecated Use inferTomeBookIndex — kept for callers expecting 1|2. */
export function inferTomeEdition(item: GearItemRef): 1 | 2 {
  return inferTomeBookIndex(item) === 1 ? 2 : 1;
}

/**
 * Coupling mode for a tome. Nature uses the heal kit (HoT), not the feed's buff map.
 */
export function inferTomeCouplingMode(
  item: GearItemRef,
  schoolToMode?: Record<string, string>,
): TomeCouplingMode {
  const school = inferTomeSchool(item);
  if (school === "nature") return "heal";

  const h = haystack(item);
  const map = schoolToMode ?? {};
  if (school && map[school]) return map[school] as TomeCouplingMode;

  for (const [key, mode] of Object.entries(map)) {
    if (h.includes(key)) return mode as TomeCouplingMode;
  }
  if (/frost|ice|winter|glacier/.test(h)) return (map.frost as TomeCouplingMode) ?? "elemental";
  if (/lightning|storm|thunder/.test(h)) return (map.lightning as TomeCouplingMode) ?? "elemental";
  if (/holy|light|divine|sun/.test(h)) return (map.holy as TomeCouplingMode) ?? "heal";
  if (/arcane|void|cosmic/.test(h)) return (map.arcane as TomeCouplingMode) ?? "buff";
  if (/fire|flame|ember|inferno/.test(h)) return (map.fire as TomeCouplingMode) ?? "elemental";
  if (/shadow|dark/.test(h)) return "elemental";
  return "elemental";
}

function skillByBookIndex(
  slots: GrudgeWeaponSlot[] | undefined,
  slotType: string,
  bookIndex: 0 | 1,
): { skill: GrudgeWeaponSkill; slot: GrudgeWeaponSlot } | null {
  const slot = slots?.find((s) => s.type === slotType);
  if (!slot?.skills?.length) return null;
  const skill = slot.skills[bookIndex] ?? slot.skills[0];
  if (!skill) return null;
  return { skill, slot };
}

function findCouplingSkill(
  modifier: ModifierWeapon,
  skillId: string,
  slotType: string,
): { skill: GrudgeWeaponSkill; slot: GrudgeWeaponSlot } | null {
  for (const entry of Object.values(modifier.couplingModes ?? {})) {
    const slot = entry?.slots?.find((s) => s.type === slotType);
    const skill = slot?.skills?.find((s) => s.id === skillId);
    if (skill && slot) return { skill, slot };
  }
  return null;
}

function asFlat(skill: GrudgeWeaponSkill, slot: GrudgeWeaponSlot): FlatWeaponSkill {
  return {
    ...skill,
    slotType: slot.type,
    slotLabel: slot.label,
    unlockTier: slot.unlockTier,
  };
}

/** Nature: HoT from heal kit + Growth stack from buff ability (feed ids, not tier numbers). */
function resolveNatureCoupling(
  modifier: ModifierWeapon,
  bookIndex: 0 | 1,
): OffhandCouplingPair | null {
  const heal = modifier.couplingModes?.heal;
  const sec = skillByBookIndex(heal?.slots, "secondary", bookIndex);
  // Grasp of Growth = stack identity; grimoire gets Mirror Image (second book in buff ability list).
  const grasp = findCouplingSkill(modifier, "tome_buff_grasp", "ability");
  const mirror = findCouplingSkill(modifier, "tome_buff_mirror", "ability");
  const ab = bookIndex === 0 ? grasp : mirror;
  if (!sec || !ab) return null;
  return { slot2: asFlat(sec.skill, sec.slot), slot3: asFlat(ab.skill, ab.slot) };
}

export interface OffhandCouplingPair {
  slot2: FlatWeaponSkill;
  slot3: FlatWeaponSkill;
}

/**
 * Resolve coupled skills for hotbar slots 2 & 3, or null when coupling does not apply.
 */
export function resolveOffhandCoupling(
  doc: GrudgeWeaponSkillsDoc | undefined,
  mainhandApiId: string | null | undefined,
  offhandItem: GearItemRef,
): OffhandCouplingPair | null {
  if (!doc || !mainhandApiId || !offhandItem) return null;
  if (!isOneHandMainhand(mainhandApiId)) return null;

  const kind = offhandModifierKind(offhandItem);
  if (!kind) return null;

  const modifier = modifierWeapon(doc, kind === "shield" ? "SHIELD" : "TOME");
  if (!modifier) return null;

  if (kind === "tome") {
    const valid = modifier.mechanic?.validMainhands;
    if (valid && !valid.includes(mainhandApiId.toUpperCase())) return null;

    const school = inferTomeSchool(offhandItem);
    const bookIndex = inferTomeBookIndex(offhandItem);
    if (school === "nature") return resolveNatureCoupling(modifier, bookIndex);

    const mode = inferTomeCouplingMode(offhandItem, modifier.mechanic?.schoolToMode);
    const entry = modifier.couplingModes?.[mode];
    const sec = skillByBookIndex(entry?.slots, "secondary", bookIndex);
    const ab = skillByBookIndex(entry?.slots, "ability", bookIndex);
    if (!sec || !ab) return null;
    return { slot2: asFlat(sec.skill, sec.slot), slot3: asFlat(ab.skill, ab.slot) };
  }

  const variant = inferShieldVariant(offhandItem);
  const entry = modifier.shieldTypes?.[variant] ?? modifier.shieldTypes?.buckler;
  const sec = skillByBookIndex(entry?.slots, "secondary", 0);
  const ab = skillByBookIndex(entry?.slots, "ability", 0);
  if (!sec || !ab) return null;
  return { slot2: asFlat(sec.skill, sec.slot), slot3: asFlat(ab.skill, ab.slot) };
}

/** Apply off-hand coupling to a hotbar grid (0-based indices 1 & 2). */
export function applyOffhandCouplingToGrid<T extends FlatWeaponSkill | null>(
  grid: T[],
  doc: GrudgeWeaponSkillsDoc | undefined,
  mainhandApiId: string | null | undefined,
  offhandItem: GearItemRef,
  blocking = false,
): T[] {
  if (!blocking) return grid;
  const pair = resolveOffhandCoupling(doc, mainhandApiId, offhandItem);
  if (!pair || grid.length < 3) return grid;
  const out = [...grid] as T[];
  out[1] = pair.slot2 as T;
  out[2] = pair.slot3 as T;
  return out;
}