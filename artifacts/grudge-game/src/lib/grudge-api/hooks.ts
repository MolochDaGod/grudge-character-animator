import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { WeaponType } from "@workspace/game-content";
import { fetchWeaponSkills } from "./client";
import type {
  FlatWeaponSkill,
  GrudgeClassId,
  GrudgeWeaponSkillsDoc,
  GrudgeWeaponType,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

export const grudgeKeys = {
  weaponSkills: ["grudge", "weaponSkills"] as const,
};

/**
 * Live weapon-skill catalog from the Grudge ObjectStore.
 * Cached 24h (per the API's caching guidance) and auto-refetches for updates.
 */
export function useGrudgeWeaponSkills(): UseQueryResult<
  GrudgeWeaponSkillsDoc,
  Error
> {
  return useQuery({
    queryKey: grudgeKeys.weaponSkills,
    queryFn: ({ signal }) => fetchWeaponSkills(signal),
    staleTime: DAY_MS,
    gcTime: DAY_MS,
    retry: 2,
  });
}

// ── Pure derivation helpers (safe to call outside React) ──────────────────────

/**
 * Map the game-content WeaponType (lowercase) to the API's UPPERCASE weapon id.
 * Types with no API equivalent (pick/other) are intentionally omitted.
 */
export const GAME_TO_API_WEAPON: Partial<Record<WeaponType, string>> = {
  sword: "SWORD",
  axe: "AXE",
  hammer: "HAMMER",
  mace: "MACE",
  staff: "STAFF",
  bow: "BOW",
  spear: "SPEAR",
  dagger: "DAGGER",
  shield: "SHIELD",
};

/** Find a weapon type by its API id (case-insensitive), e.g. "SWORD" or "sword". */
export function findWeaponType(
  doc: GrudgeWeaponSkillsDoc | undefined,
  weaponId: string | null | undefined,
): GrudgeWeaponType | undefined {
  if (!doc || !weaponId) return undefined;
  const up = weaponId.toUpperCase();
  return doc.weaponTypes.find((w) => w.id.toUpperCase() === up);
}

/** Resolve a weapon type from a game-content WeaponType (lowercase). */
export function weaponTypeForGameType(
  doc: GrudgeWeaponSkillsDoc | undefined,
  type: WeaponType,
): GrudgeWeaponType | undefined {
  return findWeaponType(doc, GAME_TO_API_WEAPON[type]);
}

/** All weapon types a class may wield, in the API's declared order. */
export function weaponTypesForClass(
  doc: GrudgeWeaponSkillsDoc | undefined,
  classId: GrudgeClassId,
): GrudgeWeaponType[] {
  if (!doc) return [];
  const allowed = new Set(
    (doc.classRestrictions[classId] ?? []).map((id) => id.toUpperCase()),
  );
  return doc.weaponTypes.filter((w) => allowed.has(w.id.toUpperCase()));
}

/**
 * Flatten an equipped weapon's slots into a single ordered skill list
 * (primary → secondary → ability → ultimate), preserving slot context.
 * This is what populates the per-character Skills grid / hotbar.
 */
export function flattenWeaponSkills(
  weaponType: GrudgeWeaponType | undefined,
): FlatWeaponSkill[] {
  if (!weaponType) return [];
  return weaponType.slots.flatMap((slot) =>
    slot.skills.map((skill) => ({
      ...skill,
      slotType: slot.type,
      slotLabel: slot.label,
      unlockTier: slot.unlockTier,
    })),
  );
}

/**
 * Build a fixed-length grid (default 9 slots) of an equipped weapon's skills,
 * padding the tail with nulls for empty slots. Matches the HUD's 9-slot grid.
 */
export function weaponSkillGrid(
  weaponType: GrudgeWeaponType | undefined,
  size = 9,
): (FlatWeaponSkill | null)[] {
  const flat = flattenWeaponSkills(weaponType);
  const grid: (FlatWeaponSkill | null)[] = [];
  for (let i = 0; i < size; i++) grid.push(flat[i] ?? null);
  return grid;
}
