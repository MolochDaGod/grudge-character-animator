// ── Live /world context snapshot for the AI agent ─────────────────────────────
//
// Captures gameplay state, bindings, scene QA zones, equipment meshes, and
// recent logs so the Cloudflare worker (Gemini) can diagnose and propose fixes.

import {
  ANIM_LIBRARY_BAKED,
  LOCO_BEHAVIOR_GROUPS,
  type LocoBehaviorId,
  type WorldAiContext,
} from "@workspace/game-content";
import { snapshotAnimBindings, SKILL_SLOT_COUNT } from "./animBindings";
import { categoryForMesh } from "./appearanceStore";
import { LOCO_QA_ZONES } from "./locoQa";
import { getAgentLogSnapshot } from "./worldAgentLog";
import { moveInput, parkour, physicsTune, playerPos } from "./worldStore";

/** Authored collider / QA zones the agent can reference when directing tests. */
export const SCENE_COLLIDER_ZONES = [
  {
    id: "parkour_climb_wall",
    label: "Parkour climb wall",
    hint: "Fixed cuboid at x≈-22 — jump at wall + hold G to latch",
  },
  {
    id: "wall_run_corridor",
    label: "Wall-run corridor",
    hint: "Parallel walls at x≈-22, z≈+4 — sprint+jump between them",
  },
  {
    id: "swim_pool",
    label: "Swim QA pool",
    hint: "Blue pool at x≈10 — registered water volume, buoyancy + swim locomotion",
  },
  {
    id: "building_kit",
    label: "Building kit (keep, stairs, ladder)",
    hint: "Rapier trimesh colliders from kit GLBs — ladder volumes for vertical climb",
  },
  {
    id: "player_capsule",
    label: "Player capsule",
    hint: "Rapier capsule collider on GameCharacter — wall rays + ground probe each frame",
  },
] as const;

export interface CaptureWorldAiContextInput {
  grudgeId: string;
  race: string;
  classId?: string;
  weaponType?: string;
  presetId?: string;
  route?: string;
  skills?: { slot: number; id: string; label: string; animKey: string }[];
  liveMeshes?: { name: string; visible: boolean }[];
}

export function captureWorldAiContext(input: CaptureWorldAiContextInput): WorldAiContext {
  const snap = snapshotAnimBindings();
  const behaviorOverrides: { id: LocoBehaviorId; baked: string }[] = [];
  for (const g of LOCO_BEHAVIOR_GROUPS) {
    for (const b of g.behaviors) {
      const baked = snap.behaviors[b.id];
      if (baked) behaviorOverrides.push({ id: b.id, baked });
    }
  }

  const categories = [...new Set(ANIM_LIBRARY_BAKED.map((a) => a.category))].sort();
  const now = Date.now();

  return {
    screen: "world",
    route: input.route ?? "/game/world",
    character: {
      grudgeId: input.grudgeId,
      race: input.race,
      classId: input.classId,
      weaponType: input.weaponType,
      presetId: input.presetId,
    },
    gameplay: {
      position: [playerPos.x, playerPos.y, playerPos.z],
      parkourEnabled: parkour.enabled,
      climbHeld: parkour.climb,
      physics: {
        gravity: physicsTune.gravity,
        agilityMult: physicsTune.agilityMult,
      },
      moveInput: { ...moveInput },
    },
    bindings: {
      skills: Array.from({ length: SKILL_SLOT_COUNT }, (_, slot) => ({
        slot,
        baked: snap.skill[slot] ?? null,
        blend: snap.skillBlend[slot] ?? null,
      })),
      behaviorOverrides,
    },
    animationLibrary: {
      totalBakedClips: ANIM_LIBRARY_BAKED.length,
      categories,
    },
    scene: {
      colliderZones: SCENE_COLLIDER_ZONES.map((z) => ({ ...z })),
      qaMarkers: LOCO_QA_ZONES.map((z) => ({
        id: z.id,
        label: z.label,
        pos: z.pos,
      })),
    },
    equipment: {
      liveMeshes: (input.liveMeshes ?? []).map((m) => ({
        name: m.name,
        visible: m.visible,
        category: categoryForMesh(m.name),
      })),
    },
    recentLogs: getAgentLogSnapshot().map((e) => ({
      tag: e.tag,
      message: e.message,
      agoMs: now - e.ts,
    })),
  };
}