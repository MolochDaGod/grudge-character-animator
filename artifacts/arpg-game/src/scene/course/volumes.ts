// Interaction-volume defaults + course transform defaults.
//
// The course GLB is a generically-named SketchUp building (every mesh is
// "Material2"), so obstacles can NOT be detected by name. Instead the traversal
// moves are driven by hand-placed AABB volumes the user positions in-app against
// the real geometry (no GPU here → placement is tunable + persisted). These are
// sensible human-scale starting points laid out in a row near the origin; the
// in-app editor repositions them.

import type { InteractionVolume, VolumeKind } from "./traversalMath";

export interface CourseTransform {
  enabled: boolean;
  scale: number;
  posX: number;
  posY: number;
  posZ: number;
  yawDeg: number;
}

// Source course bbox ≈ 177×146×233 units; 0.05 puts it at ≈ 9×7×12 m, a walkable
// two-ish-storey structure. Fully tunable from the editor.
export const DEFAULT_COURSE_TRANSFORM: CourseTransform = {
  // Off by default — the gun range targets sit down-range (−Z) and read cleaner
  // without the obstacle building at the origin. Toggle on in the Course tuner.
  enabled: false,
  scale: 0.05,
  posX: 0,
  posY: 0,
  posZ: 0,
  yawDeg: 0,
};

export const VOLUME_LABELS: Record<VolumeKind, string> = {
  vault: "Vault",
  crawl: "Crawl",
  hoop: "Hoop Hang",
  deadlift: "Deadlift",
  monkeybars: "Monkey Bars",
};

export const VOLUME_COLORS: Record<VolumeKind, string> = {
  vault: "#f59e0b",
  crawl: "#22c55e",
  hoop: "#38bdf8",
  deadlift: "#a855f7",
  monkeybars: "#ef4444",
};

export const DEFAULT_VOLUMES: InteractionVolume[] = [
  { id: "vault-1", kind: "vault", pos: [0, 0.5, 2.5], size: [2, 1, 0.7], yawDeg: 0 },
  { id: "crawl-1", kind: "crawl", pos: [0, 0.4, 4.5], size: [2, 0.8, 1.6], yawDeg: 0 },
  { id: "hoop-1", kind: "hoop", pos: [0, 1.7, 6.5], size: [1.2, 1.4, 1.2], yawDeg: 0 },
  { id: "deadlift-1", kind: "deadlift", pos: [2.5, 0.5, 2.5], size: [1.2, 1, 1.2], yawDeg: 0 },
  { id: "bars-1", kind: "monkeybars", pos: [0, 2.4, 9], size: [1.4, 0.5, 4], yawDeg: 0 },
];

let volumeSeq = 0;
export function nextVolumeId(kind: VolumeKind): string {
  volumeSeq += 1;
  return `${kind}-new-${volumeSeq}`;
}
