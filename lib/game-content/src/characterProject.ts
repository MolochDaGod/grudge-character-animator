/**
 * Portable Character Studio project — authored tuning that ships with a
 * deployable hero (weapon grips, cast timing, VFX overrides, body posture).
 * Serialized by character-viewer; consumed by /world and api-server.
 */

import type { ClassId } from "./classes";
import type { CastSpec } from "./castSpec";
import type { SkillVfxProfile } from "./skillVfxProfile";
import type { ViewerClassPicks, ViewerLaunchBuild } from "./buildHandoff";

export const CHARACTER_PROJECT_VERSION = 1 as const;

export type CharacterProjectVersion = typeof CHARACTER_PROJECT_VERSION;

/** Weapon damage role — mirrors viewer weapons.ts. */
export type ProjectWeaponDamageRole = "blade" | "pierce" | "blunt" | "shield" | "none";

/** Per-weapon grip + combat-aim overrides (viewer WeaponOffset). */
export interface ProjectWeaponOffset {
  pos?: [number, number, number];
  rot?: [number, number, number];
  lhPos?: [number, number, number];
  lhRot?: [number, number, number];
  stowPos?: [number, number, number];
  stowRot?: [number, number, number];
  role?: ProjectWeaponDamageRole;
  tip?: [number, number, number];
  edge?: [number, number, number];
}

export interface ProjectMeshTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
}

export interface ProjectBodyTuning {
  leanSpine: number;
  leanNeck: number;
  leanShoulder: number;
  leanHips: number;
  handRollDeg: number;
  handSize: number;
  bicepSize: number;
  thighSize: number;
  chestSize: number;
}

/** Per-skill cast timing override (runtime tokens stripped). */
export type ProjectCastOverride = Pick<
  CastSpec,
  "rel" | "skillId" | "blend" | "extend" | "followRel" | "vfx"
>;

export interface CharacterProjectIdentity {
  raceId: string;
  classId: ClassId | null;
  harvestMode: boolean;
  activePrefabId: string | null;
  grudgeId: string | null;
}

export interface CharacterProjectVisual {
  gearPresetId: string | null;
  visibleMeshes: string[];
  hiddenMeshes: string[];
  activeWeapon: string;
  activeStandaloneWeapon: string | null;
  sheathed: boolean;
  stanceMode: "combat" | "harvest" | "build";
  selectedTextureUrl: string | null;
  skinTint: string | null;
}

export interface CharacterProjectAuthored {
  weaponOffsets: Record<string, ProjectWeaponOffset>;
  weaponTypeOffsets: Record<string, ProjectWeaponOffset>;
  meshTransforms: Record<string, ProjectMeshTransform>;
  bodyTuning: ProjectBodyTuning;
  /** Sparse per-skill cast overrides keyed by skill id. */
  castOverrides: Record<string, ProjectCastOverride>;
  /** Sparse per-skill VFX overrides keyed by skill id. */
  skillVfx: Record<string, SkillVfxProfile>;
}

export interface CharacterProject {
  v: CharacterProjectVersion;
  id: string;
  name: string;
  updatedAt: string;
  identity: CharacterProjectIdentity;
  visual: CharacterProjectVisual;
  authored: CharacterProjectAuthored;
  /** Viewer class tier picks (classId → tier → skill names). */
  classPicks?: ViewerClassPicks;
  attributePoints?: Record<string, number>;
  /** Optional embedded launch handoff for one-click /world deploy. */
  launch?: ViewerLaunchBuild;
}

export function defaultBodyTuning(): ProjectBodyTuning {
  return {
    leanSpine: 0,
    leanNeck: 0,
    leanShoulder: 0,
    leanHips: 0,
    handRollDeg: 0,
    handSize: 1,
    bicepSize: 1,
    thighSize: 1,
    chestSize: 1,
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Validate + normalize a parsed JSON blob into a CharacterProject. */
export function parseCharacterProject(raw: unknown): CharacterProject | null {
  if (!isRecord(raw) || raw.v !== CHARACTER_PROJECT_VERSION) return null;
  if (typeof raw.id !== "string" || typeof raw.name !== "string") return null;
  if (!isRecord(raw.identity) || !isRecord(raw.visual) || !isRecord(raw.authored)) {
    return null;
  }

  const identity = raw.identity;
  const visual = raw.visual;
  const authored = raw.authored;

  if (typeof identity.raceId !== "string") return null;
  if (!Array.isArray(visual.visibleMeshes) || !Array.isArray(visual.hiddenMeshes)) {
    return null;
  }

  return {
    v: CHARACTER_PROJECT_VERSION,
    id: raw.id,
    name: raw.name,
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : new Date().toISOString(),
    identity: {
      raceId: identity.raceId,
      classId: (identity.classId as ClassId | null) ?? null,
      harvestMode: identity.harvestMode === true,
      activePrefabId:
        typeof identity.activePrefabId === "string" ? identity.activePrefabId : null,
      grudgeId: typeof identity.grudgeId === "string" ? identity.grudgeId : null,
    },
    visual: {
      gearPresetId: typeof visual.gearPresetId === "string" ? visual.gearPresetId : null,
      visibleMeshes: visual.visibleMeshes.filter((m): m is string => typeof m === "string"),
      hiddenMeshes: visual.hiddenMeshes.filter((m): m is string => typeof m === "string"),
      activeWeapon: typeof visual.activeWeapon === "string" ? visual.activeWeapon : "unarmed",
      activeStandaloneWeapon:
        typeof visual.activeStandaloneWeapon === "string"
          ? visual.activeStandaloneWeapon
          : null,
      sheathed: visual.sheathed === true,
      stanceMode:
        visual.stanceMode === "harvest" || visual.stanceMode === "build"
          ? visual.stanceMode
          : visual.stanceMode === "social"
            ? "build"
            : "combat",
      selectedTextureUrl:
        typeof visual.selectedTextureUrl === "string" ? visual.selectedTextureUrl : null,
      skinTint: typeof visual.skinTint === "string" ? visual.skinTint : null,
    },
    authored: {
      weaponOffsets: (isRecord(authored.weaponOffsets)
        ? authored.weaponOffsets
        : {}) as Record<string, ProjectWeaponOffset>,
      weaponTypeOffsets: (isRecord(authored.weaponTypeOffsets)
        ? authored.weaponTypeOffsets
        : {}) as Record<string, ProjectWeaponOffset>,
      meshTransforms: (isRecord(authored.meshTransforms)
        ? authored.meshTransforms
        : {}) as Record<string, ProjectMeshTransform>,
      bodyTuning: isRecord(authored.bodyTuning)
        ? ({ ...defaultBodyTuning(), ...authored.bodyTuning } as ProjectBodyTuning)
        : defaultBodyTuning(),
      castOverrides: (isRecord(authored.castOverrides)
        ? authored.castOverrides
        : {}) as Record<string, ProjectCastOverride>,
      skillVfx: (isRecord(authored.skillVfx)
        ? authored.skillVfx
        : {}) as Record<string, SkillVfxProfile>,
    },
    classPicks: isRecord(raw.classPicks) ? (raw.classPicks as ViewerClassPicks) : undefined,
    attributePoints: isRecord(raw.attributePoints)
      ? (raw.attributePoints as Record<string, number>)
      : undefined,
    launch: isRecord(raw.launch) ? (raw.launch as unknown as ViewerLaunchBuild) : undefined,
  };
}

/** Suggested filename for a project export. */
export function characterProjectFilename(project: CharacterProject): string {
  const slug = project.id.replace(/[^a-z0-9_-]+/gi, "-").replace(/^-|-$/g, "") || "character";
  return `${slug}.grudge-project.json`;
}