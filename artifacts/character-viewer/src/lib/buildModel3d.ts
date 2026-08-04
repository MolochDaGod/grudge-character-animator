import type { AttributePoints } from "../types/grudgeStats";
import type { ClassPicks, ClassId, GrudgeRaceId } from "../types/grudgeClasses";
import { repoRaceIdFor } from "../types/grudgeClasses";
import type { Model3dPayload } from "./grudgeAPI";

/** grudge6 race FBX prefixes — matches @shared/fleet RACE_GRUDGE6 */
const RACE_PREFIX: Record<GrudgeRaceId, string> = {
  human: "WK_",
  barbarian: "BRB_",
  elf: "ELF_",
  dwarf: "DWF_",
  orc: "ORC_",
  undead: "UD_",
};

const WEAPON_SLOTS = new Set([
  "axe", "hammer", "sword", "pick", "spear", "bow", "staff", "shield",
]);

/** Mirror grudge6Equipment SLOT_DEFS — strip race prefix before matching. */
const SLOT_PATTERNS: Array<{ slot: string; re: RegExp; noVariant?: boolean }> = [
  { slot: "body", re: /^Units_Body_([A-Z])$/i },
  { slot: "arms", re: /^Units_Arms_([A-Z])$/i },
  { slot: "legs", re: /^Units_Legs_([A-Z])$/i },
  { slot: "head", re: /^Units_head_([A-Z])$/i },
  { slot: "shoulders", re: /^Units_shoulderpads_([A-Z])$/i },
  { slot: "axe", re: /(?:Units_|weapon_)axe_([A-Z])$/i },
  { slot: "hammer", re: /(?:Units_|weapon_)hammer_([A-Z])$/i },
  { slot: "sword", re: /(?:Units_|weapon_)[Ss]word_([A-Z])$/i },
  { slot: "pick", re: /(?:Units_|weapon_)pick$/i, noVariant: true },
  { slot: "spear", re: /(?:Units_|weapon_)[Ss]pear$/i, noVariant: true },
  { slot: "bow", re: /(?:Units_|weapon_)[Bb]ow$/i, noVariant: true },
  { slot: "staff", re: /(?:Units_|weapon_)staff_([A-Z])$/i },
  { slot: "shield", re: /(?:Units_|)[Ss]hield_([A-Z])$/i },
  { slot: "bag", re: /(?:Xtra_|Units_)bag$/i, noVariant: true },
  { slot: "wood", re: /(?:Xtra_|Units_)wood$/i, noVariant: true },
  { slot: "quiver", re: /(?:Xtra_|Units_)quiver$/i, noVariant: true },
];

/** Warlords CLASS_STARTING_GEAR keys use worg, not worge. */
export function normalizeClassIdForSave(classId: string): string {
  return classId === "worge" ? "worg" : classId;
}

/**
 * Convert viewer mesh visibility → grudge6 slot map (body: "A", sword: "B", …).
 * Games read this via setupGrudge6Equipment — NOT raw mesh-name booleans.
 */
export function visibleMeshesToGrudge6Slots(
  meshNames: string[],
  hiddenMeshes: Set<string>,
  raceId: GrudgeRaceId,
): { equippedMeshes: Record<string, string>; weaponSlots: Record<string, string> } {
  const prefix = RACE_PREFIX[raceId] ?? "WK_";
  const equippedMeshes: Record<string, string> = {};
  const weaponSlots: Record<string, string> = {};

  for (const fullName of meshNames) {
    if (hiddenMeshes.has(fullName)) continue;
    const stripped = fullName.startsWith(prefix) ? fullName.slice(prefix.length) : fullName;

    for (const pat of SLOT_PATTERNS) {
      const match = stripped.match(pat.re);
      if (!match) continue;
      const variant = pat.noVariant ? "_default" : (match[1] || "A").toUpperCase();
      if (WEAPON_SLOTS.has(pat.slot)) weaponSlots[pat.slot] = variant;
      else equippedMeshes[pat.slot] = variant;
      break;
    }
  }

  return { equippedMeshes, weaponSlots };
}

export function buildSkillLoadouts(
  classId: string | null,
  picks: Record<string, ClassPicks>,
): Record<string, unknown> {
  if (!classId) return {};
  const classPicks = picks[classId];
  if (!classPicks) return {};
  return { [classId]: classPicks };
}

export function buildModel3dPayload(input: {
  raceId: GrudgeRaceId;
  meshNames: string[];
  hiddenMeshes: Set<string>;
  textureUrl: string;
  raceColor: string;
  classId: ClassId | null;
  harvestMode: boolean;
  picks: Record<string, ClassPicks>;
  attributePoints: AttributePoints;
  grudgeDisplayId: string | null;
}): Model3dPayload {
  const prefix = RACE_PREFIX[input.raceId] ?? "WK_";
  const { equippedMeshes, weaponSlots: rawWeapons } = visibleMeshesToGrudge6Slots(
    input.meshNames,
    input.hiddenMeshes,
    input.raceId,
  );
  // Tutorial / harvest entry: race mesh with NO weapons equipped
  const weaponSlots = input.harvestMode ? {} : rawWeapons;

  return {
    baseModelId: `${prefix}Characters_customizable`,
    equippedMeshes,
    weaponSlots,
    faceVariant: "A",
    skinColor: "#e8c39e",
    armorColor: input.raceColor,
    capeEnabled: false,
    scale: 1,
    grudge6: true,
    renderPipeline: "grudge6",
    sourceUrl: "https://character.grudge-studio.com/foundry",
    skillLoadouts: buildSkillLoadouts(input.classId, input.picks),
    attributePoints: input.attributePoints,
    grudgeDisplayId: input.grudgeDisplayId,
    grudgeCode: input.grudgeDisplayId,
  };
}

/** Repo race slug for logging / legacy adapters (WK_, ELF_, … live under grudge6 ids). */
export function fleetRaceId(raceId: GrudgeRaceId): string {
  return repoRaceIdFor(raceId);
}