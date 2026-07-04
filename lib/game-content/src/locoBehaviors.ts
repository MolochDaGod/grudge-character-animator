// ── Locomotion behavior slots ─────────────────────────────────────────────────
//
// Stable game-facing IDs for every standard movement state the /world character
// controller can enter. Each slot maps to a catalog `key` in `animations.ts` for
// its default clip; players override the baked path via animBindings.behaviors.

import { ANIM_BY_KEY } from "./animations";
import { atlasBakedForBehavior } from "./locomotionAtlas";

/** Every assignable locomotion / traversal / water behavior. */
export type LocoBehaviorId =
  // Ground gait
  | "idle"
  | "walk"
  | "run"
  | "sprint"
  // Jump / air
  | "jump_start"
  | "jump_air"
  | "double_jump"
  | "fall"
  // Land
  | "land"
  | "land_normal"
  | "land_roll"
  | "land_hurt"
  // Climb / ledge
  | "climb"
  | "climb_short_ledge"
  | "climb_ladder"
  | "mantle"
  // Wall parkour
  | "wall_run"
  | "wall_jump"
  | "wall_hang"
  // Water
  | "swim"
  | "tread_water"
  | "dive_in"
  | "fall_in"
  | "run_to_fall"
  | "run_to_dive_in"
  | "swim_to_edge"
  // Dodge rolls
  | "roll_f"
  | "roll_b"
  | "roll_l"
  | "roll_r";

export interface LocoBehaviorDef {
  id: LocoBehaviorId;
  label: string;
  hint: string;
  /** Catalog anim key whose `baked` path is the default clip. */
  defaultAnimKey: string;
  /** True = held loop overlay; false = one-shot. */
  loop: boolean;
}

export interface LocoBehaviorGroup {
  id: string;
  label: string;
  behaviors: LocoBehaviorDef[];
}

export const LOCO_BEHAVIOR_GROUPS: LocoBehaviorGroup[] = [
  {
    id: "ground",
    label: "Ground gait",
    behaviors: [
      { id: "idle", label: "Idle", hint: "Standing still", defaultAnimKey: "idle", loop: true },
      { id: "walk", label: "Walk", hint: "Alt+W band", defaultAnimKey: "walk", loop: true },
      { id: "run", label: "Run", hint: "W band", defaultAnimKey: "run", loop: true },
      { id: "sprint", label: "Sprint", hint: "Shift+W band", defaultAnimKey: "sprint", loop: true },
    ],
  },
  {
    id: "jump",
    label: "Jump / air",
    behaviors: [
      {
        id: "jump_start",
        label: "Jump start",
        hint: "Grounded Space — takeoff",
        defaultAnimKey: "jump_start",
        loop: false,
      },
      {
        id: "jump_air",
        label: "Jump air",
        hint: "Held while ascending / apex",
        defaultAnimKey: "jump_air",
        loop: true,
      },
      {
        id: "double_jump",
        label: "Double jump",
        hint: "Mid-air Space flip",
        defaultAnimKey: "double_jump",
        loop: false,
      },
      {
        id: "fall",
        label: "Fall",
        hint: "Descending, not on wall",
        defaultAnimKey: "fall",
        loop: true,
      },
    ],
  },
  {
    id: "land",
    label: "Land",
    behaviors: [
      { id: "land", label: "Land (generic)", hint: "Any touchdown", defaultAnimKey: "land", loop: false },
      {
        id: "land_normal",
        label: "Land normal",
        hint: "Soft landing from low fall",
        defaultAnimKey: "land_normal",
        loop: false,
      },
      {
        id: "land_roll",
        label: "Land + roll",
        hint: "Hard fall or dodge landing",
        defaultAnimKey: "land_roll",
        loop: false,
      },
      {
        id: "land_hurt",
        label: "Land hurt",
        hint: "Very hard impact",
        defaultAnimKey: "land_hurt",
        loop: false,
      },
    ],
  },
  {
    id: "climb",
    label: "Climb / ledge",
    behaviors: [
      {
        id: "climb",
        label: "Climb (wall)",
        hint: "Held loop while wall-grabbed",
        defaultAnimKey: "wall_climb",
        loop: true,
      },
      {
        id: "climb_short_ledge",
        label: "Climb short ledge",
        hint: "Vault a low obstacle",
        defaultAnimKey: "climb_short_ledge",
        loop: false,
      },
      {
        id: "climb_ladder",
        label: "Climb ladder",
        hint: "Inside ladder volume",
        defaultAnimKey: "climb_ladder",
        loop: true,
      },
      {
        id: "mantle",
        label: "Mantle",
        hint: "Top out over a ledge",
        defaultAnimKey: "climb_to_top",
        loop: false,
      },
    ],
  },
  {
    id: "wall",
    label: "Wall parkour",
    behaviors: [
      {
        id: "wall_run",
        label: "Wall run",
        hint: "Glide along wall plane",
        defaultAnimKey: "wall_run",
        loop: true,
      },
      {
        id: "wall_jump",
        label: "Wall jump",
        hint: "Space near wall — kick off",
        defaultAnimKey: "wall_jump_start",
        loop: false,
      },
      {
        id: "wall_hang",
        label: "Wall hang",
        hint: "Latched, not climbing",
        defaultAnimKey: "wall_hang_idle",
        loop: true,
      },
    ],
  },
  {
    id: "water",
    label: "Swim / water",
    behaviors: [
      { id: "swim", label: "Swim", hint: "Submerged locomotion", defaultAnimKey: "swim", loop: true },
      {
        id: "tread_water",
        label: "Tread water",
        hint: "Chest-deep, not moving",
        defaultAnimKey: "tread_water",
        loop: true,
      },
      {
        id: "dive_in",
        label: "Dive in",
        hint: "Enter water from edge",
        defaultAnimKey: "dive_in",
        loop: false,
      },
      {
        id: "fall_in",
        label: "Fall in",
        hint: "Drop into water from height",
        defaultAnimKey: "fall_in",
        loop: false,
      },
      {
        id: "run_to_fall",
        label: "Run to fall",
        hint: "Sprint off a ledge",
        defaultAnimKey: "run_to_fall",
        loop: false,
      },
      {
        id: "run_to_dive_in",
        label: "Run to dive in",
        hint: "Sprint into water",
        defaultAnimKey: "run_to_dive_in",
        loop: false,
      },
      {
        id: "swim_to_edge",
        label: "Swim to edge",
        hint: "Exit water at shore",
        defaultAnimKey: "swim_to_edge",
        loop: false,
      },
    ],
  },
  {
    id: "dodge",
    label: "Dodge rolls",
    behaviors: [
      { id: "roll_f", label: "Roll forward", hint: "C + forward", defaultAnimKey: "dodge_roll_f", loop: false },
      { id: "roll_b", label: "Roll back", hint: "C + back", defaultAnimKey: "dodge_roll_b", loop: false },
      { id: "roll_l", label: "Roll left", hint: "C + left", defaultAnimKey: "dodge_roll_l", loop: false },
      { id: "roll_r", label: "Roll right", hint: "C + right", defaultAnimKey: "dodge_roll_r", loop: false },
    ],
  },
];

export const ALL_LOCO_BEHAVIOR_IDS: LocoBehaviorId[] = LOCO_BEHAVIOR_GROUPS.flatMap((g) =>
  g.behaviors.map((b) => b.id),
);

export function locoBehaviorDef(id: LocoBehaviorId): LocoBehaviorDef | undefined {
  for (const g of LOCO_BEHAVIOR_GROUPS) {
    const b = g.behaviors.find((x) => x.id === id);
    if (b) return b;
  }
  return undefined;
}

/** Default baked clip path for a behavior (undefined = no asset baked yet). */
export function defaultBakedForBehavior(id: LocoBehaviorId): string | undefined {
  return (
    atlasBakedForBehavior(id) ??
    (() => {
      const def = locoBehaviorDef(id);
      if (!def) return undefined;
      return ANIM_BY_KEY[def.defaultAnimKey]?.baked;
    })()
  );
}

/** Empty behavior overrides map (all null = use defaults). */
export function emptyBehaviorBindings(): Record<LocoBehaviorId, string | null> {
  const m = {} as Record<LocoBehaviorId, string | null>;
  for (const id of ALL_LOCO_BEHAVIOR_IDS) m[id] = null;
  return m;
}