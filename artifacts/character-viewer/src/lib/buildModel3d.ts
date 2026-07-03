import type { AttributePoints } from "../types/grudgeStats";
import type { ClassPicks } from "../types/grudgeClasses";
import type { Model3dPayload } from "./grudgeAPI";

export function buildEquippedMeshes(
  meshNames: string[],
  hiddenMeshes: Set<string>,
): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const name of meshNames) {
    out[name] = !hiddenMeshes.has(name);
  }
  return out;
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
  raceId: string;
  meshNames: string[];
  hiddenMeshes: Set<string>;
  textureUrl: string;
  raceColor: string;
  classId: string | null;
  harvestMode: boolean;
  picks: Record<string, ClassPicks>;
  attributePoints: AttributePoints;
  grudgeDisplayId: string | null;
}): Model3dPayload {
  return {
    baseModelId: input.raceId,
    equippedMeshes: buildEquippedMeshes(input.meshNames, input.hiddenMeshes),
    weaponSlots: {},
    faceVariant: "A",
    skinColor: "#e8c39e",
    armorColor: input.raceColor,
    capeEnabled: false,
    scale: 1,
    grudge6: true,
    renderPipeline: "grudge6",
    sourceUrl: "https://character.grudge-studio.com/viewer",
    skillLoadouts: buildSkillLoadouts(input.classId, input.picks),
    attributePoints: input.attributePoints,
    grudgeDisplayId: input.grudgeDisplayId,
  };
}