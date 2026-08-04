/**
 * grudge6 race kit runtime — thin facade over deployGrudge6 SSOT.
 *
 * Prefer `deployGrudge6()` for all new call sites.
 * `loadRaceKit` remains for older consumers and maps onto the same path.
 */
import type { RaceId } from "./raceAssets";
import { RACE_ASSETS } from "./raceAssets";
import { prefixForRace, type EquipLoadout, type MeshIdApplyResult } from "./equipmentManager";
import type { PresetId } from "./gearPresets";
import {
  deployGrudge6,
  applyRaceAtlas,
  fleetRaceToKitId,
  HUMAN_HEIGHT_M,
  type DeployedGrudge6,
} from "./deployGrudge6";
import type { EquipmentManager } from "./equipmentManager";
import type { Group, AnimationMixer, Mesh, Object3D } from "three";

export { HUMAN_HEIGHT_M, applyRaceAtlas, fleetRaceToKitId };

export interface RaceKitUrls {
  models: string[];
  texture: string;
  prefix: string;
  raceId: RaceId;
}

/** CDN + local candidates — production GLB first (same as deployGrudge6). */
export function raceKitUrls(raceId: RaceId, cdn = "https://assets.grudge-studio.com"): RaceKitUrls {
  const asset = RACE_ASSETS[raceId];
  const prefix = prefixForRace(raceId);
  const code = prefix.replace(/_$/, "");
  const short: Record<RaceId, string> = {
    barbarians: "barbarian",
    dwarves: "dwarf",
    "high-elves": "high_elf",
    orcs: "orc",
    undead: "undead",
    "western-kingdoms": "human",
  };
  const base = cdn.replace(/\/$/, "");
  return {
    raceId,
    prefix,
    texture: asset.textureUrl,
    models: [
      `${base}/models/grudge6/races/${code}_Characters.glb`,
      `${base}/models/grudge6/${code}_Characters_customizable.glb`,
      `${base}/models/races/${short[raceId]}.glb`,
      asset.modelUrl,
      asset.modelUrl.replace(/\.FBX$/i, ".glb"),
      `${base}/models/grudge6/races/${code}_Characters.fbx`,
    ],
  };
}

export interface LoadedRaceKit {
  root: Group;
  raceId: RaceId;
  prefix: string;
  equipment: EquipmentManager;
  mixer: AnimationMixer | null;
  meshNames: string[];
  sourceUrl: string;
  heightM: number;
  lastEquip?: MeshIdApplyResult;
  deployed?: DeployedGrudge6;
}

/**
 * Load race kit via deployGrudge6 (single path).
 * @deprecated Prefer `deployGrudge6` directly.
 */
export async function loadRaceKit(
  raceId: RaceId,
  opts: {
    targetHeight?: number;
    applyAtlas?: boolean;
    unarmed?: boolean;
    presetId?: PresetId;
    meshIds?: string[];
    loadout?: EquipLoadout;
    cdn?: string;
  } = {},
): Promise<LoadedRaceKit> {
  const deployed = await deployGrudge6({
    raceId,
    meshIds: opts.meshIds,
    presetId: opts.presetId,
    unarmed: opts.unarmed,
    preferProductionGlb: true,
    loadAnimPack: true,
    targetHeightM: opts.targetHeight,
    cdn: opts.cdn,
    label: `loadRaceKit:${raceId}`,
  });

  const meshNames: string[] = [];
  deployed.model.traverse((n: Object3D) => {
    if ((n as Mesh).isMesh && n.name) meshNames.push(n.name);
  });

  return {
    root: deployed.root,
    raceId: deployed.raceId,
    prefix: prefixForRace(deployed.raceId),
    equipment: deployed.equipment,
    mixer: deployed.mixer,
    meshNames,
    sourceUrl: deployed.sourceUrl,
    heightM: deployed.heightM,
    lastEquip: {
      matched: Array(deployed.diagnosis.equipMatched).fill("matched"),
      missing: [],
    },
    deployed,
  };
}
