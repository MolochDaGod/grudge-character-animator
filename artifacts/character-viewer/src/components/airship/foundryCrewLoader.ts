/**
 * Foundry crew load — THIN wrapper over @workspace/character-kit deployGrudge6.
 *
 * Do NOT reimplement scale / equip / facing / anim here.
 * All grudge6 correctness lives in character-kit/src/deployGrudge6.ts (SSOT).
 *
 * Create preview rules (mapped to deploy opts only):
 *   1. Race only / unarmed → preset unarmed
 *   2. Race + class → gear preset mesh_ids + anim pack
 *   3. Optional modelPath / prefab mesh_ids from save
 */
import * as THREE from "three";
import {
  PREFABS,
  prefabVisual,
  type PrefabCharacter,
  type PrefabRaceId,
} from "@workspace/game-content";
import {
  deployGrudge6,
  setDeployedGait,
  fleetRaceToKitId,
  classToPresetId,
  HUMAN_HEIGHT_M,
  type RaceId,
  type PresetId,
  type DeployedGrudge6,
} from "@workspace/character-kit";
import { createGltfLoader } from "../../lib/gltfLoader";

export interface FoundryCrewHero {
  id: string;
  name: string;
  raceId?: string;
  classId?: string;
  level?: number;
  avatarUrl?: string | null;
  /** Optional model3d path from Railway user save */
  modelPath?: string | null;
  /** Canonical 24-hero prefab slug (class kit) */
  prefabId?: string | null;
  /** Force unarmed mesh even if class is set (harvest / race-only preview) */
  unarmed?: boolean;
  /** Optional explicit mesh_ids from save */
  meshIds?: string[] | null;
  /** The saved look (model3d): which piece is worn in each slot. Goes over the class kit. */
  saved?: { equippedMeshes: Record<string, string>; weaponSlots: Record<string, string> } | null;
}

export interface LoadedCrew {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  heightM: number;
  /** Full deploy handle when path is grudge6 SSOT */
  deployed?: DeployedGrudge6;
}

/** Map fleet race ids → viewer / character-kit RaceId */
export function mapRaceToViewerId(raceId?: string): string {
  return fleetRaceToKitId(raceId || "human");
}

/** Normalize API / UI class ids onto prefab class ids. */
export function normalizePrefabClassId(classId?: string | null): string | null {
  if (!classId) return null;
  const c = classId.toLowerCase();
  if (c === "worg" || c === "worge") return "worge";
  if (c === "warrior" || c === "mage" || c === "ranger") return c;
  return c;
}

/** Look up the 24-hero starting prefab for race × class. */
export function prefabForRaceClass(
  raceId?: string | null,
  classId?: string | null,
): PrefabCharacter | null {
  if (!raceId || !classId) return null;
  const race = raceId.toLowerCase().replace(/[^a-z]/g, "") as PrefabRaceId;
  const cls = normalizePrefabClassId(classId);
  if (!cls) return null;
  const raceMap: Record<string, PrefabRaceId> = {
    human: "human",
    westernkingdoms: "human",
    wk: "human",
    barbarian: "barbarian",
    barbarians: "barbarian",
    brb: "barbarian",
    dwarf: "dwarf",
    dwarves: "dwarf",
    dwf: "dwarf",
    elf: "elf",
    highelves: "elf",
    highelf: "elf",
    orc: "orc",
    orcs: "orc",
    undead: "undead",
    ud: "undead",
  };
  const prefabRace = raceMap[race] ?? (race as PrefabRaceId);
  return (
    (PREFABS as PrefabCharacter[]).find(
      (p: PrefabCharacter) => p.raceId === prefabRace && p.classId === cls,
    ) ?? null
  );
}

function resolveMeshIds(hero: FoundryCrewHero, raceId: RaceId): string[] | undefined {
  if (hero.meshIds?.length) return hero.meshIds;
  if (hero.unarmed || (!hero.classId && !hero.prefabId)) return undefined; // deploy uses unarmed preset

  const prefabList = PREFABS as PrefabCharacter[];
  const prefab =
    (hero.prefabId ? prefabList.find((p: PrefabCharacter) => p.id === hero.prefabId) : null) ||
    prefabForRaceClass(hero.raceId, hero.classId);
  if (prefab) {
    try {
      return prefabVisual(prefab).visibleMeshes;
    } catch {
      /* fall through */
    }
  }
  return undefined;
}

/**
 * Load crew mesh via deployGrudge6 SSOT only.
 * Capsule fallback only if deploy throws (never preferred path).
 */
export async function loadFoundryCrewHero(hero: FoundryCrewHero): Promise<LoadedCrew> {
  const raceId = fleetRaceToKitId(hero.raceId || "human");
  const presetId: PresetId = classToPresetId(hero.classId, hero.unarmed);
  const meshIds = resolveMeshIds(hero, raceId);

  try {
    const deployed = await deployGrudge6({
      raceId,
      meshIds,
      presetId,
      unarmed: hero.unarmed || (!hero.classId && !hero.prefabId),
      classId: hero.classId,
      modelUrl: hero.modelPath,
      preferProductionGlb: true,
      loadAnimPack: true,
      label: hero.name || hero.id,
      createGltfLoader: async () => {
        const loader = await createGltfLoader();
        return loader;
      },
    });

    // Dressed the way the player saved it. The class kit only stands in when nothing was saved.
    if (hero.saved) {
      if (Object.keys(hero.saved.equippedMeshes).length) deployed.equipment.applyMeshIds([]); // start from plain clothes
      deployed.equipment.unequipAllWeapons(); // only what was saved, not the class kit's shield or bow
      deployed.equipment.applyLoadout(hero.saved);
    }

    deployed.root.name = `crew_${hero.id}`;
    deployed.root.userData.heroId = hero.id;
    deployed.root.userData.raceId = raceId;
    deployed.root.userData.prefabId = hero.prefabId ?? null;
    deployed.root.userData.pipeline = "grudge6";
    deployed.root.userData.heightM = deployed.heightM;
    deployed.root.userData.siTargetM = HUMAN_HEIGHT_M;

    if (!deployed.diagnosis.ok) {
      console.warn(
        `[foundryCrew] ${hero.name} deploy warnings/errors:`,
        deployed.diagnosis.errors,
        deployed.diagnosis.warnings,
      );
    }

    return {
      root: deployed.root,
      mixer: deployed.mixer,
      idleAction: deployed.idleAction,
      walkAction: deployed.walkAction,
      heightM: deployed.heightM,
      deployed,
    };
  } catch (e) {
    console.error("[foundryCrew] deployGrudge6 failed — no Meshy/capsule hero", hero.name, e);
    // Fail-visible: empty group tagged failed (caller may skip). No fake capsule.
    const g = new THREE.Group();
    g.name = `crew_fail_${hero.id}`;
    g.userData.pipeline = "failed";
    g.userData.heroId = hero.id;
    g.userData.error = String(e);
    return {
      root: g,
      mixer: null,
      idleAction: null,
      walkAction: null,
      heightM: 0,
    };
  }
}

export function setCrewAnim(crew: LoadedCrew, mode: "idle" | "walk"): void {
  if (crew.deployed) {
    setDeployedGait(crew.deployed, mode);
    return;
  }
  if (!crew.mixer) return;
  const gait = (crew as LoadedCrew & { setGait?: (m: boolean, s?: number) => void }).setGait;
  if (gait) {
    gait(mode === "walk", mode === "walk" ? 0.55 : 0);
    return;
  }
  const FADE = 0.2;
  if (mode === "walk" && crew.walkAction) {
    crew.walkAction.enabled = true;
    crew.walkAction.setEffectiveTimeScale(1);
    crew.walkAction.play();
    if (crew.idleAction) crew.idleAction.crossFadeTo(crew.walkAction, FADE, false);
    else crew.walkAction.setEffectiveWeight(1);
  } else if (crew.idleAction) {
    crew.idleAction.enabled = true;
    crew.idleAction.setEffectiveTimeScale(1);
    crew.idleAction.play();
    if (crew.walkAction) crew.walkAction.crossFadeTo(crew.idleAction, FADE, false);
    else crew.idleAction.setEffectiveWeight(1);
  }
}
