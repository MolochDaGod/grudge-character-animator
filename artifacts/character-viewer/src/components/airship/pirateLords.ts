/**
 * Pirate Lords of The Grudge — deck NPCs (Meshy toon bipeds).
 *
 * Replaces legacy Mixamo auto-skin pipeline (racalvin-king / scourge / john wayne).
 * Source zips:
 *   D:\Games\Models\racalvintoon.zip
 *   D:\Games\Models\scourgefaithtoon.zip
 *   D:\Games\Models\cptjohnwaynetoon.zip
 *
 * Runtime assets: /assets/world/pirate-lords/toon/*
 * Height: 2.0 m · hip root motion stripped (DeckCrewAI owns XZ)
 * Deck: scene (2).glb pathfinding + foot IK
 */
import * as THREE from "three";
import type { DeckLocId } from "./deck/DeckLocations";
import type { LoadedCrew } from "./foundryCrewLoader";
import { PIRATE_HEIGHT_M } from "./mixamoMotionPack";
import {
  buildToonPirateLord,
  type BuiltToonLord,
} from "./toonPirateLordLoader";
import { createLordFootIk, type LordIkHandle } from "./deck/LordFootIk";

export const PIRATE_LORD_HEIGHT_M = PIRATE_HEIGHT_M;

export type LordDeckMode = "wander" | "station" | "patrol";

export interface PirateLordDef {
  id: string;
  name: string;
  title: string;
  homeId: DeckLocId;
  /** Meshy toon pack key under /toon/ */
  toonId: "racalvin" | "scourge" | "johnwayne";
  color: string;
  /**
   * wander  = pathfind whole deck (Ra Calvin)
   * station = stay at home post (John at wheel, Scourge at bow)
   * patrol  = short loop near home
   */
  deckMode: LordDeckMode;
  /** @deprecated kept for type compat — unused */
  models?: string[];
  preferSkinnedGlb?: boolean;
}

/**
 * Product stations (deck SSOT):
 *   John Wayne → helm wheel
 *   Scourge    → fore (bow / front of ship)
 *   Ra Calvin  → walks the deck
 */
export const PIRATE_LORDS: PirateLordDef[] = [
  {
    id: "captain-john-wayne",
    name: "Captain John Wayne",
    title: "At the wheel",
    homeId: "wheel",
    toonId: "johnwayne",
    color: "#38bdf8",
    deckMode: "station",
  },
  {
    id: "scourge",
    name: "Scourge",
    title: "Blazeheart · bow watch",
    homeId: "stairs_fore",
    toonId: "scourge",
    color: "#ef4444",
    deckMode: "station",
  },
  {
    id: "racalvin-king",
    name: "Ra Calvin",
    title: "The Pirate King",
    homeId: "quarterdeck",
    toonId: "racalvin",
    color: "#f6c945",
    deckMode: "wander",
  },
];

export type LoadedPirateLord = LoadedCrew & {
  def: PirateLordDef;
  setGait?: (moving: boolean, speed01?: number) => void;
  runAction?: THREE.AnimationAction | null;
  pipeline?: string;
  footIk?: LordIkHandle;
  attachFootIk?: (opts: {
    scene: THREE.Scene;
    collider: THREE.Object3D | null;
  }) => void;
};

export async function loadPirateLord(
  def: PirateLordDef,
): Promise<LoadedPirateLord> {
  const built: BuiltToonLord = await buildToonPirateLord({
    toonId: def.toonId,
    heightM: PIRATE_HEIGHT_M,
    lordId: def.id,
  });

  const g = built.root;
  g.userData.pirateLord = true;
  g.userData.lordId = def.id;
  g.userData.pipeline = built.pipeline;
  g.userData.toonId = def.toonId;
  g.userData.heightM = built.heightM;
  g.userData.displayName = `${def.name} · ${def.title}`;
  g.userData.motionRoles = Object.keys(built.actions);

  let footIk: LordIkHandle | undefined;

  const attachFootIk = (opts: {
    scene: THREE.Scene;
    collider: THREE.Object3D | null;
  }) => {
    if (footIk) {
      footIk.setCollider(opts.collider);
      return;
    }
    const clips = [
      built.idleAction.getClip(),
      built.walkAction.getClip(),
      ...(built.runAction ? [built.runAction.getClip()] : []),
    ];
    footIk = createLordFootIk(built.root, {
      scene: opts.scene,
      outer: g,
      clips,
      walkAction: built.walkAction,
      collider: opts.collider,
      heightM: built.heightM,
    });
    footIk.setWalkAction(built.walkAction);
    console.info(
      `[pirateLords] ${def.id} FootIK + meshy-toon/${def.toonId}`,
    );
  };

  console.info(
    `[pirateLords] ${def.id} pipeline=${built.pipeline} h=${built.heightM.toFixed(2)}m`,
  );

  return {
    root: g,
    mixer: built.mixer,
    idleAction: built.idleAction,
    walkAction: built.walkAction,
    heightM: built.heightM,
    def,
    setGait: built.setGait,
    runAction: built.runAction,
    pipeline: built.pipeline,
    get footIk() {
      return footIk;
    },
    attachFootIk,
  };
}

export async function loadAllPirateLords(): Promise<LoadedPirateLord[]> {
  const out: LoadedPirateLord[] = [];
  for (const d of PIRATE_LORDS) {
    try {
      out.push(await loadPirateLord(d));
    } catch (e) {
      console.error("[pirateLords] failed", d.id, e);
    }
  }
  if (!out.length) {
    throw new Error(
      "No pirate lords loaded — check /assets/world/pirate-lords/toon/",
    );
  }
  return out;
}
