// ── Locomotion QA course data ─────────────────────────────────────────────────
//
// Single source of truth for the /world movement test harness: teleport zones,
// scenario checklist, and which ANIM_LIBRARY categories count as locomotion QA.
// Pure data — no WebGL / Rapier — so headless scripts can import zone bounds.

import type { AnimCategory } from "@workspace/game-content";

export type LocoMode =
  | "ground"
  | "air"
  | "ladder"
  | "wall_climb"
  | "wall_run"
  | "swim"
  | "dodge"
  | "mantle";

export interface LocoQaZone {
  id: string;
  label: string;
  pos: [number, number, number];
  /** Camera-relative facing yaw applied on warp (radians). */
  yaw: number;
  hint: string;
}

/** Teleport targets aligned to authored course geometry. */
export const LOCO_QA_ZONES: LocoQaZone[] = [
  {
    id: "spawn",
    label: "Spawn",
    pos: [0, 2, 0],
    yaw: 0,
    hint: "Baseline ground locomotion — walk, sprint, jump.",
  },
  {
    id: "climb_wall",
    label: "Climb Wall",
    pos: [-22, 2, -1],
    yaw: Math.PI,
    hint: "Face the tall wall. Jump at it (hold G to grab), then W to climb; Space to wall-jump off.",
  },
  {
    id: "wall_run",
    label: "Wall Run",
    pos: [-22, 2, 8],
    yaw: 0,
    hint: "Sprint forward between the parallel walls while airborne.",
  },
  {
    id: "ledges",
    label: "Ledges",
    pos: [-12, 2, 7],
    yaw: -Math.PI / 2,
    hint: "Stepped platforms — mantle and foot-IK landing tests.",
  },
  {
    id: "ladder",
    label: "Ladder",
    pos: [0, 2, -20],
    yaw: Math.PI,
    hint: "Keep ladder — W ascends, S descends on the keep back wall.",
  },
  {
    id: "stairs",
    label: "Stairs",
    pos: [16, 2, -6],
    yaw: Math.PI,
    hint: "Kit ramps + steps — foot planting on uneven ground.",
  },
  {
    id: "water_pool",
    label: "Water Pool",
    pos: [10, 1.1, 0],
    yaw: 0,
    hint: "Walk into the pool — swim locomotion + buoyancy (surface ≈ y 0.4).",
  },
];

/** Categories surfaced in the Locomotion QA clip browser. */
export const LOCO_CLIP_CATEGORIES: AnimCategory[] = ["locomotion", "traversal", "swimming"];

export interface LocoQaScenario {
  id: string;
  label: string;
  /** Zone id that best exercises this scenario (for the teleport shortcut). */
  zoneId: string;
}

export const LOCO_QA_SCENARIOS: LocoQaScenario[] = [
  { id: "ground_walk", label: "Ground walk / run", zoneId: "spawn" },
  { id: "sprint", label: "Sprint (Shift)", zoneId: "spawn" },
  { id: "jump", label: "Jump / double-jump flip", zoneId: "spawn" },
  { id: "wall_run", label: "Wall run", zoneId: "wall_run" },
  { id: "wall_climb", label: "Wall grab / climb", zoneId: "climb_wall" },
  { id: "mantle", label: "Mantle ledge", zoneId: "climb_wall" },
  { id: "ladder", label: "Ladder climb", zoneId: "ladder" },
  { id: "stairs", label: "Stairs / foot IK", zoneId: "stairs" },
  { id: "swim", label: "Swim in pool", zoneId: "water_pool" },
];

export function zoneById(id: string): LocoQaZone | undefined {
  return LOCO_QA_ZONES.find((z) => z.id === id);
}