// ── Terrain locomotion modes ───────────────────────────────────────────────────
//
// Maps the active traversal context (ground, swim, climb, wall-run, crawl, …)
// to baked locomotion bands and overlay loops. GameCharacter picks a mode each
// frame from physics/volume probes and drives overlays + gait through these tables.

import { TRAVERSAL_DEFAULTS, WALL_RUN_BAKED } from "./animDefaults";
import { STAIRS_ATLAS, atlasSwimBand } from "./locomotionAtlas";
import type { LocoBand } from "./animDefaults";

export type TerrainLocoMode =
  | "ground"
  | "swim"
  | "swim_edge"
  | "ladder"
  | "wall_climb"
  | "wall_run"
  | "wall_hang"
  | "crawl"
  | "slide"
  | "crouch"
  | "cover"
  | "stairs_up"
  | "stairs_down";

export interface TerrainLocoSet {
  /** Optional looping overlay while this mode is active (replaces gait clips). */
  overlay?: string;
  /** Overlay blend 0..1 when layering over a reduced locomotion base. */
  overlayBlend?: number;
  /** Per-band baked paths when no full-body overlay is used. */
  bands?: Partial<Record<LocoBand, string>>;
  /** Gait target override: false = hold idle band under overlay. */
  allowGait?: boolean;
}

function swimBand(band: LocoBand): string {
  return atlasSwimBand(band);
}

export const TERRAIN_LOCO: Record<TerrainLocoMode, TerrainLocoSet> = {
  ground: { allowGait: true },
  // Water: tread when idle, swim when moving, swim_fast when sprinting (all characters).
  swim: {
    overlayBlend: 0.78,
    allowGait: true,
    bands: {
      idle: swimBand("idle"), // tread_water
      walk: swimBand("walk"), // swim
      run: swimBand("run"), // swim
      sprint: swimBand("sprint"), // swim_fast
    },
  },
  ladder: {
    overlay: TRAVERSAL_DEFAULTS.ladder,
    overlayBlend: 1,
    allowGait: false,
  },
  wall_climb: {
    overlay: TRAVERSAL_DEFAULTS.ladder,
    overlayBlend: 1,
    allowGait: false,
  },
  wall_run: {
    overlay: WALL_RUN_BAKED,
    overlayBlend: 0.85,
    allowGait: true,
  },
  wall_hang: {
    overlay: TRAVERSAL_DEFAULTS.wall_hang,
    overlayBlend: 1,
    allowGait: false,
  },
  crawl: {
    overlay: TRAVERSAL_DEFAULTS.crawl,
    overlayBlend: 0.9,
    allowGait: false,
  },
  slide: {
    overlay: TRAVERSAL_DEFAULTS.slide,
    overlayBlend: 0.88,
    allowGait: false,
  },
  swim_edge: {
    allowGait: false,
    overlayBlend: 0.88,
    bands: { idle: swimBand("idle"), walk: swimBand("walk") },
  },
  crouch: {
    allowGait: true,
    overlayBlend: 0.85,
    bands: {
      idle: "locomotion/crouch_idle",
      walk: "locomotion/sneak_l",
      run: "locomotion/sneak_l",
      sprint: "locomotion/sneak_l",
    },
  },
  // Back-to-wall cover (Left Ctrl). Peek uses cover_sneak overlays in GameCharacter.
  cover: {
    allowGait: false,
    overlay: "locomotion/crouch_idle",
    overlayBlend: 1,
  },
  stairs_up: {
    allowGait: true,
    bands: { walk: STAIRS_ATLAS.up, run: STAIRS_ATLAS.up, sprint: STAIRS_ATLAS.up },
  },
  stairs_down: {
    allowGait: true,
    bands: { walk: STAIRS_ATLAS.down, run: STAIRS_ATLAS.down, sprint: STAIRS_ATLAS.down },
  },
};

/** Resolve a terrain band path, falling back to Venom forward locomotion. */
export function terrainBandBaked(mode: TerrainLocoMode, band: LocoBand): string | undefined {
  const set = TERRAIN_LOCO[mode];
  return set.bands?.[band];
}