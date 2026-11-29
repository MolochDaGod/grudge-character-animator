/**
 * Bake the live viewer kit onto a Railway character UUID.
 * Does not invent ids — PATCH characters.id model3d only.
 */
import { buildModel3dPayload } from "./buildModel3d";
import { patchCharacterModel3d, type Model3dPayload } from "./grudgeAPI";
import { snapshotCharacterProject } from "./characterProjectIo";
import { useCharacterStore } from "../hooks/useCharacterStore";
import { useGrudgeStore } from "../hooks/useGrudgeStore";
import { skillsForEquipped, asAnimPackId, CLASS_DEFAULT_WEAPON, PREFAB_BY_ID } from "@workspace/game-content";
import type { GrudgeRaceId } from "../types/grudgeClasses";
import { readActiveCharacterId } from "./viewerQuery";

export function buildViewerModel3d(): Model3dPayload | null {
  const grudge = useGrudgeStore.getState();
  const char = useCharacterStore.getState();
  if (!grudge.raceId) return null;

  const classKey = grudge.harvestMode ? "warrior" : grudge.classId;
  const prefab = grudge.activePrefabId ? PREFAB_BY_ID[grudge.activePrefabId] : null;
  const apiWeapon =
    prefab?.apiWeapon ??
    (classKey && classKey in CLASS_DEFAULT_WEAPON
      ? CLASS_DEFAULT_WEAPON[classKey as keyof typeof CLASS_DEFAULT_WEAPON]
      : null);
  const pack = asAnimPackId(char.activeWeapon);
  const skills = grudge.harvestMode ? [] : skillsForEquipped(apiWeapon, pack);

  const payload = buildModel3dPayload({
    raceId: grudge.raceId as GrudgeRaceId,
    meshNames: char.meshNames,
    hiddenMeshes: char.hiddenMeshes,
    textureUrl: char.selectedTextureUrl,
    raceColor: char.selectedRace.color,
    classId: grudge.classId,
    harvestMode: grudge.harvestMode,
    picks: grudge.picks,
    attributePoints: grudge.attributePoints,
    grudgeDisplayId: grudge.grudgeId,
  });

  payload.animPack = pack ?? char.activeWeapon ?? null;
  payload.weaponSkillIds = skills.map((s) => s.id);
  payload.hotbar = skills.slice(0, 6).map((s) => ({
    id: s.id,
    animKey: s.animKey,
    baked: s.baked,
    label: s.label,
  }));
  if (prefab) {
    payload.prefabId = prefab.id;
    payload.startingPrefabId = prefab.id;
  }
  return payload;
}

export async function bakeViewerToCharacterUuid(
  characterId?: string | null,
): Promise<{ ok: boolean; characterId: string | null; detail: string }> {
  const id = (characterId || readActiveCharacterId() || "").trim();
  if (!id) {
    return {
      ok: false,
      characterId: null,
      detail: "No Railway character UUID. Open /viewer?characterId=<uuid> or pick a hero on My Heroes first.",
    };
  }
  const model3d = buildViewerModel3d();
  if (!model3d) {
    return { ok: false, characterId: id, detail: "Pick a race (and class) before baking." };
  }
  try {
    await patchCharacterModel3d(id, model3d);
    snapshotCharacterProject({ id });
    return {
      ok: true,
      characterId: id,
      detail: `Baked kit → ${id.slice(0, 8)}… · pack ${model3d.animPack ?? "—"} · ${model3d.weaponSkillIds?.length ?? 0} skills`,
    };
  } catch (err) {
    return {
      ok: false,
      characterId: id,
      detail: err instanceof Error ? err.message : "PATCH model3d failed",
    };
  }
}
