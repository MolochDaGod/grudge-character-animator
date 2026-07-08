import {
  buildLaunchPayload,
  CHARACTER_PROJECT_VERSION,
  characterProjectFilename,
  parseCharacterProject,
  type CharacterProject,
  type ProjectCastOverride,
} from "@workspace/game-content";
import { snapshotVfxOverrides, applyVfxSnapshot } from "./skillVfxOverrides";
import { useCharacterStore } from "../hooks/useCharacterStore";
import { useEditorStore } from "../hooks/useEditorStore";
import { useGrudgeStore } from "../hooks/useGrudgeStore";
import { RACES } from "../types/races";
import type { ClassId } from "../types/grudgeClasses";
import type { WeaponType } from "../types/weapons";
import type { StanceMode, WeaponOffset } from "../hooks/useCharacterStore";

const WEAPON_OFFSET_KEY = "cv:weaponOffsets";
const WEAPON_TYPE_OFFSET_KEY = "cv:weaponTypeOffsets";
const MESH_XFORM_PREFIX = "cv:meshTransforms:";
const CAST_OVERRIDE_KEY = "cv:castOverrides";


function readCastOverrides(): Record<string, ProjectCastOverride> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(CAST_OVERRIDE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ProjectCastOverride>) : {};
  } catch {
    return {};
  }
}

function writeCastOverrides(o: Record<string, ProjectCastOverride>): void {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(o).length === 0) window.localStorage.removeItem(CAST_OVERRIDE_KEY);
    else window.localStorage.setItem(CAST_OVERRIDE_KEY, JSON.stringify(o));
  } catch {
    /* ignore */
  }
}

function persistWeaponOffsets(o: Record<string, WeaponOffset>): void {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(o).length === 0) window.localStorage.removeItem(WEAPON_OFFSET_KEY);
    else window.localStorage.setItem(WEAPON_OFFSET_KEY, JSON.stringify(o));
  } catch {
    /* ignore */
  }
}

function persistWeaponTypeOffsets(o: Partial<Record<WeaponType, WeaponOffset>>): void {
  if (typeof window === "undefined") return;
  try {
    if (Object.keys(o).length === 0) window.localStorage.removeItem(WEAPON_TYPE_OFFSET_KEY);
    else window.localStorage.setItem(WEAPON_TYPE_OFFSET_KEY, JSON.stringify(o));
  } catch {
    /* ignore */
  }
}

function persistMeshTransforms(raceId: string, t: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  try {
    const key = MESH_XFORM_PREFIX + raceId;
    if (Object.keys(t).length === 0) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(t));
  } catch {
    /* ignore */
  }
}

/** Snapshot the live studio state into a portable CharacterProject. */
export function snapshotCharacterProject(opts?: {
  id?: string;
  name?: string;
}): CharacterProject | null {
  const g = useGrudgeStore.getState();
  const c = useCharacterStore.getState();
  const e = useEditorStore.getState();

  const raceId = g.raceId ?? c.selectedRace.id;
  const grudgeId = g.grudgeId;
  const prefabId = g.activePrefabId;

  const hidden = [...c.hiddenMeshes];
  const visible = c.meshNames.filter((n) => !c.hiddenMeshes.has(n));

  const castOverrides = { ...readCastOverrides() };
  const { castSpec } = e;
  if (castSpec.skillId) {
    castOverrides[castSpec.skillId] = {
      rel: castSpec.rel,
      skillId: castSpec.skillId,
      blend: castSpec.blend,
      extend: castSpec.extend,
      followRel: castSpec.followRel,
      vfx: castSpec.vfx,
    };
  }

  const launch =
    g.raceId && (g.harvestMode || g.classId)
      ? buildLaunchPayload({
          mode: "world",
          raceId: g.raceId,
          classId: g.classId as ClassId | null,
          harvestMode: g.harvestMode,
          picks: g.picks,
          attributePoints: g.attributePoints,
          grudgeId: g.grudgeId,
          activePrefabId: g.activePrefabId,
        })
      : undefined;

  const id =
    opts?.id ??
    prefabId ??
    grudgeId ??
    `race-${raceId}-${g.classId ?? "harvest"}`;

  const name =
    opts?.name ??
    (prefabId ? prefabId.replace(/-/g, " ") : `${c.selectedRace.name} build`);

  return {
    v: CHARACTER_PROJECT_VERSION,
    id,
    name,
    updatedAt: new Date().toISOString(),
    identity: {
      raceId,
      classId: g.classId,
      harvestMode: g.harvestMode,
      activePrefabId: prefabId,
      grudgeId,
    },
    visual: {
      gearPresetId: c.gearPresetId,
      visibleMeshes: visible,
      hiddenMeshes: hidden,
      activeWeapon: c.activeWeapon,
      activeStandaloneWeapon: c.activeStandaloneWeapon,
      sheathed: c.sheathed,
      stanceMode: c.stanceMode as CharacterProject["visual"]["stanceMode"],
      selectedTextureUrl: c.selectedTextureUrl,
      skinTint: c.selectedSkinTint,
    },
    authored: {
      weaponOffsets: { ...c.weaponOffsets },
      weaponTypeOffsets: { ...(c.weaponTypeOffsets as Record<string, WeaponOffset>) },
      meshTransforms: { ...c.meshTransforms },
      bodyTuning: { ...c.bodyTuning },
      castOverrides,
      skillVfx: snapshotVfxOverrides(),
    },
    classPicks: g.picks,
    attributePoints: g.attributePoints,
    launch,
  };
}

/** Apply a CharacterProject to the live viewer stores. */
export function hydrateCharacterProject(project: CharacterProject): boolean {
  const race = RACES.find((r) => r.id === project.identity.raceId);
  if (!race) return false;

  const g = useGrudgeStore.getState();
  g.setRace(project.identity.raceId as Parameters<typeof g.setRace>[0]);
  if (project.identity.harvestMode) {
    g.setHarvestMode(true);
  } else if (project.identity.classId) {
    g.setClass(project.identity.classId);
  }
  if (project.identity.activePrefabId) {
    g.setActivePrefab(project.identity.activePrefabId);
  }
  if (project.identity.grudgeId) {
    g.stampGrudgeId(project.identity.grudgeId);
  }
  if (project.classPicks) {
    for (const [classId, picks] of Object.entries(project.classPicks)) {
      g.setClassPicks(classId as ClassId, picks);
    }
  }
  if (project.attributePoints) {
    g.setAttributePoints(project.attributePoints as Parameters<typeof g.setAttributePoints>[0]);
  }

  persistWeaponOffsets(project.authored.weaponOffsets as Record<string, WeaponOffset>);
  persistWeaponTypeOffsets(
    project.authored.weaponTypeOffsets as Partial<Record<WeaponType, WeaponOffset>>,
  );
  persistMeshTransforms(project.identity.raceId, project.authored.meshTransforms);
  writeCastOverrides(project.authored.castOverrides);
  applyVfxSnapshot(project.authored.skillVfx);

  const c = useCharacterStore.getState();
  c.setSelectedRace(race);
  if (project.visual.selectedTextureUrl) {
    c.setSelectedTextureUrl(project.visual.selectedTextureUrl);
  }
  c.setSkinTint(project.visual.skinTint);
  c.setActiveWeapon(project.visual.activeWeapon);
  c.setStandaloneWeapon(project.visual.activeStandaloneWeapon);
  c.setSheathed(project.visual.sheathed);
  c.setStanceMode(project.visual.stanceMode as StanceMode);
  c.setVisibleMeshes(project.visual.visibleMeshes);
  useCharacterStore.setState({
    weaponOffsets: { ...project.authored.weaponOffsets } as Record<string, WeaponOffset>,
    weaponTypeOffsets: {
      ...project.authored.weaponTypeOffsets,
    } as Partial<Record<WeaponType, WeaponOffset>>,
    meshTransforms: { ...project.authored.meshTransforms },
    bodyTuning: { ...project.authored.bodyTuning },
    gearPresetId: project.visual.gearPresetId,
  });

  return true;
}

export function downloadCharacterProject(project: CharacterProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = characterProjectFilename(project);
  a.click();
  URL.revokeObjectURL(url);
}

export async function loadCharacterProjectFromFile(file: File): Promise<CharacterProject | null> {
  try {
    const text = await file.text();
    const parsed = parseCharacterProject(JSON.parse(text));
    return parsed;
  } catch {
    return null;
  }
}

function studioApiRoot(): string {
  const base = import.meta.env.VITE_API_BASE as string | undefined;
  if (base) return `${base.replace(/\/+$/, "")}/api`;
  return "/api";
}

/** Push skill VFX overrides to api-server (per grudge id). */
export async function publishProjectVfxToApi(project: CharacterProject): Promise<void> {
  const gid = project.identity.grudgeId;
  if (!gid || Object.keys(project.authored.skillVfx).length === 0) return;

  const root = studioApiRoot();
  for (const [skillId, config] of Object.entries(project.authored.skillVfx)) {
    await fetch(`${root}/skills/${encodeURIComponent(gid)}/vfx/${encodeURIComponent(skillId)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config }),
    });
  }
}

/** Persist full project blob to api-server studio_projects table. */
export async function saveProjectToApi(
  project: CharacterProject,
  accountGid = "studio",
): Promise<boolean> {
  const res = await fetch(`${studioApiRoot()}/projects/${encodeURIComponent(project.id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: project.name, accountGid, data: project }),
  });
  return res.ok;
}

export async function loadProjectFromApi(projectId: string): Promise<CharacterProject | null> {
  const res = await fetch(`${studioApiRoot()}/projects/${encodeURIComponent(projectId)}`);
  if (!res.ok) return null;
  const body = (await res.json()) as { data?: unknown };
  return body.data ? parseCharacterProject(body.data) : null;
}