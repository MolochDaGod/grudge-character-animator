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
  | "land_hard"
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
  // Dodge rolls / air evade
  | "roll_f"
  | "roll_b"
  | "roll_l"
  | "roll_r"
  | "aerial_evade"
  // Slide / crawl (adventure)
  | "slide"
  | "crawl"
  // Cover / sneak / crouch (Left Ctrl near walls)
  | "stand_to_cover"
  | "cover_to_stand"
  | "crouch_idle"
  | "sneak_l"
  | "sneak_r"
  | "cover_sneak_l"
  | "cover_sneak_r"
  // Harvest / interact
  | "harvest"
  | "bandage"
  // Dash / charge motion
  | "charge_start"
  | "charge_dash";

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
        label: "Double jump (front flip)",
        hint: "Mid-air Space when not near wall — front_flip from start, then air loop",
        defaultAnimKey: "front_flip",
        loop: false,
      },
      {
        id: "fall",
        label: "Fall / air",
        hint: "Airborne after flip / free fall",
        defaultAnimKey: "jump_air",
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
        label: "Land soft",
        hint: "Soft landing from a short hop",
        defaultAnimKey: "land_normal",
        loop: false,
      },
      {
        id: "land_hard",
        label: "Hard land (no damage)",
        hint: "Medium fall / firm impact — wall_jump_land clip",
        defaultAnimKey: "wall_jump_land",
        loop: false,
      },
      {
        id: "land_roll",
        label: "Land + roll",
        hint: "Optional roll out of a hard land",
        defaultAnimKey: "land_roll",
        loop: false,
      },
      {
        id: "land_hurt",
        label: "Land hurt",
        hint: "Fall-damage impact",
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
        hint: "Held loop while wall-grabbed on tall faces (>2m)",
        defaultAnimKey: "wall_climb_loop",
        loop: true,
      },
      {
        id: "climb_short_ledge",
        label: "Climb short ledge",
        hint: "Edge-detect vault onto obstacles ≤2m tall (wall_climb + hand on lip)",
        defaultAnimKey: "wall_climb",
        loop: false,
      },
      {
        id: "climb_ladder",
        label: "Climb ladder",
        hint: "Inside ladder volume — loops last 0.5s only (skips intro 180°)",
        defaultAnimKey: "climb_ladder",
        loop: true,
      },
      {
        id: "mantle",
        label: "Mantle / top-out",
        hint: "Top portion of climbing — haul onto the ledge (climbup_1m)",
        defaultAnimKey: "climbup_1m",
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
        label: "Wall jump off climb",
        hint: "Left Alt while climbing — kick off wall (wall_jump_start)",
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
    label: "Swim / water (basic locomotion)",
    behaviors: [
      {
        id: "swim",
        label: "Swim",
        hint: "Moving in water — basic loco for all characters",
        defaultAnimKey: "swim",
        loop: true,
      },
      {
        id: "tread_water",
        label: "Tread water",
        hint: "Idle / float in water",
        defaultAnimKey: "tread_water",
        loop: true,
      },
      {
        id: "dive_in",
        label: "Dive into water",
        hint: "Enter water from edge / jump dive",
        defaultAnimKey: "dive_in",
        loop: false,
      },
      {
        id: "fall_in",
        label: "Fall into water",
        hint: "Drop into water from height",
        defaultAnimKey: "fall_in",
        loop: false,
      },
      {
        id: "run_to_fall",
        label: "Run to fall (water)",
        hint: "Sprint off a ledge into water",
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
        label: "Swim to edge / exit",
        hint: "Haul out of water onto shore",
        defaultAnimKey: "swim_to_edge",
        loop: false,
      },
    ],
  },
  {
    id: "dodge",
    label: "Directional dodges (locomotion)",
    behaviors: [
      // Universal locomotion dodges — double-tap direction (or C + dir).
      { id: "roll_f", label: "Dodge forward", hint: "Double-tap W / ↑ — dodge_fwd 1.0s", defaultAnimKey: "dodge_fwd", loop: false },
      { id: "roll_b", label: "Dodge back", hint: "Double-tap S / ↓ — dodge_back 1.6s", defaultAnimKey: "dodge_back", loop: false },
      { id: "roll_l", label: "Dodge left", hint: "Double-tap A / ← — dodge_l 1.0s", defaultAnimKey: "dodge_l", loop: false },
      { id: "roll_r", label: "Dodge right", hint: "Double-tap D / → — dodge_r 1.0s", defaultAnimKey: "dodge_r", loop: false },
      {
        id: "aerial_evade",
        label: "Aerial evade (air dodge)",
        hint: "G in air — last 1.8s of aerial_evade; 1.5s invuln (0.1s enter/exit)",
        defaultAnimKey: "aerial_evade",
        loop: false,
      },
    ],
  },
  {
    id: "slide_crawl",
    label: "Slide / crawl",
    behaviors: [
      {
        id: "slide",
        label: "Slide",
        hint: "Sprint + Left Alt — complete slide (all characters)",
        defaultAnimKey: "slide_start",
        loop: false,
      },
      {
        id: "crawl",
        label: "Crawl",
        hint: "Low crawl (crouch + move) — universal adventure",
        defaultAnimKey: "crawl",
        loop: true,
      },
    ],
  },
  {
    id: "cover",
    label: "Cover / sneak / crouch",
    behaviors: [
      {
        id: "stand_to_cover",
        label: "Enter cover",
        hint: "Left Ctrl near wall/fence — back to wall",
        defaultAnimKey: "stand_to_cover",
        loop: false,
      },
      {
        id: "cover_to_stand",
        label: "Exit cover",
        hint: "Left Ctrl again, or cast a skill (RMB focus does NOT exit)",
        defaultAnimKey: "cover_to_stand",
        loop: false,
      },
      {
        id: "crouch_idle",
        label: "Cover idle",
        hint: "Back-to-wall crouch hold while in cover",
        defaultAnimKey: "crouch_idle",
        loop: true,
      },
      {
        id: "sneak_l",
        label: "Sneak left",
        hint: "Free sneak lateral (open)",
        defaultAnimKey: "sneak_l",
        loop: true,
      },
      {
        id: "sneak_r",
        label: "Sneak right",
        hint: "Free sneak lateral (open)",
        defaultAnimKey: "sneak_r",
        loop: true,
      },
      {
        id: "cover_sneak_l",
        label: "Cover peek left",
        hint: "A while in cover — peek left of wall",
        defaultAnimKey: "cover_sneak_l",
        loop: true,
      },
      {
        id: "cover_sneak_r",
        label: "Cover peek right",
        hint: "D while in cover — peek right of wall",
        defaultAnimKey: "cover_sneak_r",
        loop: true,
      },
    ],
  },
  {
    id: "harvest",
    label: "Harvest / interact",
    behaviors: [
      {
        id: "harvest",
        label: "Harvest / gather",
        hint: "Tool swing on gather node — same for all races",
        defaultAnimKey: "harvest",
        loop: false,
      },
      {
        id: "bandage",
        label: "Bandage / reload kneel",
        hint: "plant_seed motion — bandage + gun reload",
        defaultAnimKey: "apply_bandage",
        loop: false,
      },
    ],
  },
  {
    id: "dash",
    label: "Dash / charge",
    behaviors: [
      {
        id: "charge_start",
        label: "Charge start",
        hint: "Crouch-to-sprint windup before dash (universal)",
        defaultAnimKey: "sprint_start",
        loop: false,
      },
      {
        id: "charge_dash",
        label: "Charge dash strike",
        hint: "Dash strike motion after charge start",
        defaultAnimKey: "sword_dash_attack",
        loop: false,
      },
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