import type { RaceId } from "./raceAssets";
import {
  applyHeadOverride,
  meshSlotFromName,
  type BodyProfile,
  type CustomizationSlot,
  type HeadProfile,
} from "./customizationClassify";
import { RACE_BODY_PROFILES, RACE_HEAD_PROFILES } from "./generated/customizationProfiles.data";

export interface ActiveCustomization {
  raceId: string;
  head: HeadProfile | null;
  body: BodyProfile | null;
  visibleMeshIds: string[];
}

function profileMap<T extends { meshId: string }>(list: T[]): Map<string, T> {
  return new Map(list.map((p) => [p.meshId, p]));
}

export function headProfilesForRace(raceId: string): HeadProfile[] {
  return (RACE_HEAD_PROFILES[raceId] ?? []).map((p) => applyHeadOverride(raceId, p));
}

export function bodyProfilesForRace(raceId: string): BodyProfile[] {
  return RACE_BODY_PROFILES[raceId] ?? [];
}

export function getHeadProfile(raceId: string, meshId: string): HeadProfile | undefined {
  const hit = headProfilesForRace(raceId).find((p) => p.meshId === meshId);
  return hit;
}

export function getBodyProfile(raceId: string, meshId: string): BodyProfile | undefined {
  return bodyProfilesForRace(raceId).find((p) => p.meshId === meshId);
}

export function isHeadMesh(meshId: string): boolean {
  return meshSlotFromName(meshId) === "head";
}

/** Resolve the single visible head mesh from a hidden-meshes set (viewer / lab). */
export function getActiveHeadFromHidden(
  raceId: string,
  meshNames: string[],
  hiddenMeshes: ReadonlySet<string> | Iterable<string>,
): HeadProfile | null {
  const hidden = hiddenMeshes instanceof Set ? hiddenMeshes : new Set(hiddenMeshes);
  const headMap = profileMap(headProfilesForRace(raceId));
  for (const name of meshNames) {
    if (hidden.has(name)) continue;
    const profile = headMap.get(name);
    if (profile) return profile;
    if (isHeadMesh(name)) {
      return applyHeadOverride(raceId, {
        meshId: name,
        label: name,
        kind: "partial",
        faceCapable: true,
      });
    }
  }
  return null;
}

/** Resolve the single visible head from an explicit visible list (character-kit / games). */
export function getActiveHeadFromVisible(
  raceId: string,
  visibleMeshes: string[],
): HeadProfile | null {
  const headMap = profileMap(headProfilesForRace(raceId));
  for (const name of visibleMeshes) {
    const profile = headMap.get(name);
    if (profile) return profile;
    if (isHeadMesh(name)) {
      return applyHeadOverride(raceId, {
        meshId: name,
        label: name,
        kind: "partial",
        faceCapable: true,
      });
    }
  }
  return null;
}

export function getActiveBodyFromHidden(
  raceId: string,
  meshNames: string[],
  hiddenMeshes: ReadonlySet<string> | Iterable<string>,
): BodyProfile | null {
  const hidden = hiddenMeshes instanceof Set ? hiddenMeshes : new Set(hiddenMeshes);
  const bodyMap = profileMap(bodyProfilesForRace(raceId));
  for (const name of meshNames) {
    if (hidden.has(name)) continue;
    const profile = bodyMap.get(name);
    if (profile) return profile;
  }
  return null;
}

/** Resolve the single visible body from an explicit visible list (character-kit / games). */
export function getActiveBodyFromVisible(
  raceId: string,
  visibleMeshes: string[],
): BodyProfile | null {
  const bodyMap = profileMap(bodyProfilesForRace(raceId));
  for (const name of visibleMeshes) {
    const profile = bodyMap.get(name);
    if (profile) return profile;
  }
  return null;
}

export function listVisibleMeshes(
  meshNames: string[],
  hiddenMeshes: ReadonlySet<string> | Iterable<string>,
): string[] {
  const hidden = hiddenMeshes instanceof Set ? hiddenMeshes : new Set(hiddenMeshes);
  return meshNames.filter((n) => !hidden.has(n));
}

export function resolveActiveCustomization(
  raceId: RaceId | string,
  meshNames: string[],
  hiddenMeshes: ReadonlySet<string> | Iterable<string>,
): ActiveCustomization {
  const visibleMeshIds = listVisibleMeshes(meshNames, hiddenMeshes);
  return {
    raceId,
    head: getActiveHeadFromHidden(raceId, meshNames, hiddenMeshes),
    body: getActiveBodyFromHidden(raceId, meshNames, hiddenMeshes),
    visibleMeshIds,
  };
}

/** Game / world path: character already has effective visibility applied. */
export function resolveActiveCustomizationFromVisible(
  raceId: RaceId | string,
  visibleMeshes: string[],
): ActiveCustomization {
  return {
    raceId,
    head: getActiveHeadFromVisible(raceId, visibleMeshes),
    body: getActiveBodyFromVisible(raceId, visibleMeshes),
    visibleMeshIds: [...visibleMeshes],
  };
}

export interface InclusiveMeshDefaults {
  /** Bare or open-face head — best starting point for face customization. */
  headMeshId: string | null;
  /** Lightest torso with skin visible when available. */
  bodyMeshId: string | null;
}

/** Pick inclusive head/body mesh ids for character creation defaults. */
export function pickInclusiveMeshDefaults(raceId: string): InclusiveMeshDefaults {
  const heads = headProfilesForRace(raceId);
  const bodies = bodyProfilesForRace(raceId);

  const bareHead = heads.find((h) => h.kind === "bare" && h.faceCapable);
  const openHead = heads.find((h) => h.kind === "partial" && h.faceCapable);
  const skinBody = bodies.find((b) => b.skinExposed);
  const lightBody = bodies.find((b) => b.coverage === "light" || b.coverage === "bare");

  return {
    headMeshId: (bareHead ?? openHead)?.meshId ?? null,
    bodyMeshId: (skinBody ?? lightBody)?.meshId ?? null,
  };
}

export function groupHeadsByKind(
  raceId: string,
): Record<HeadProfile["kind"], HeadProfile[]> {
  const groups: Record<HeadProfile["kind"], HeadProfile[]> = {
    bare: [],
    partial: [],
    helm: [],
  };
  for (const head of headProfilesForRace(raceId)) {
    groups[head.kind].push(head);
  }
  return groups;
}

export function meshIdsForSlot(
  raceId: string,
  slot: CustomizationSlot,
  meshNames: string[],
): string[] {
  const headIds = new Set(headProfilesForRace(raceId).map((p) => p.meshId));
  const bodyIds = new Set(bodyProfilesForRace(raceId).map((p) => p.meshId));
  return meshNames.filter((id) => {
    if (slot === "head") return headIds.has(id) || meshSlotFromName(id) === "head";
    if (slot === "body") return bodyIds.has(id) || meshSlotFromName(id) === "body";
    return meshSlotFromName(id) === slot;
  });
}