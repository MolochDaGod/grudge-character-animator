// Vietnam soldier squad — six Mixamo-rigged bodies from vietnam_soldier_pack.glb.
// Heavy is rigged (heavy.fbx); Scout/Medic/Tank/Light/Light II ship OBJ+texture
// until their Mixamo FBX is dropped into public/assets/grudges/squad/<id>/<id>.fbx.
// Until then loadMixamoGrudge falls back to Heavy's skeleton + the squad skin texture.

import { loadMixamoGrudge, type LoadedHeavy } from "./heavyLoad";

export interface SquadMember {
  id: string;
  label: string;
  modelUrl: string;
  textureUrl: string;
  color: string;
}

const SQUAD_ROOT = "/assets/grudges/squad";

export const SQUAD_MEMBERS: SquadMember[] = [
  {
    id: "scout",
    label: "Scout",
    modelUrl: `${SQUAD_ROOT}/scout/scout.fbx`,
    textureUrl: `${SQUAD_ROOT}/scout/scout_basecolor.png`,
    color: "#22c55e",
  },
  {
    id: "medic",
    label: "Medic",
    modelUrl: `${SQUAD_ROOT}/medic/medic.fbx`,
    textureUrl: `${SQUAD_ROOT}/medic/medic_basecolor.png`,
    color: "#ef4444",
  },
  {
    id: "tank",
    label: "Tank",
    modelUrl: `${SQUAD_ROOT}/tank/tank.fbx`,
    textureUrl: `${SQUAD_ROOT}/tank/tank_basecolor.png`,
    color: "#6366f1",
  },
  {
    id: "light",
    label: "Light",
    modelUrl: `${SQUAD_ROOT}/light/light.fbx`,
    textureUrl: `${SQUAD_ROOT}/light/light_basecolor.png`,
    color: "#eab308",
  },
  {
    id: "light-2",
    label: "Light II",
    modelUrl: `${SQUAD_ROOT}/light-2/light-2.fbx`,
    textureUrl: `${SQUAD_ROOT}/light-2/light-2_basecolor.png`,
    color: "#f59e0b",
  },
];

export const SQUAD_MEMBERS_BY_ID: Record<string, SquadMember> = Object.fromEntries(
  SQUAD_MEMBERS.map((m) => [m.id, m]),
);

/** Load a squad member; uses Heavy rig + squad texture when <id>.fbx is not staged yet. */
export function loadSquadMember(member: SquadMember): Promise<LoadedHeavy> {
  return loadMixamoGrudge({
    modelUrl: member.modelUrl,
    textureUrl: member.textureUrl,
  });
}