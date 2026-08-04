/**
 * Fallback camera path (legacy islands bake only).
 * Opener-scene hub rebuilds shots from deck AABB at runtime (see shotsFromDeck).
 */
export interface DefaultCamShot {
  id: string;
  pos: [number, number, number];
  look: [number, number, number];
  label?: string;
  duration?: number;
}

export const DEFAULT_ISLANDS_CUTS_META = {
  version: 1 as const,
  scene: "interdimensional_floating_islands" as const,
  savedAt: "2026-08-01T05:36:19.891Z",
};

export const DEFAULT_ISLANDS_CUTS: DefaultCamShot[] = [
  {
    id: "shot_ms9xuelt_tscv",
    pos: [5.225993020649534, 47.22035741632956, -1.260304710842417],
    look: [-0.8786326874611528, 44.491057177320585, -0.4810270332055702],
    label: "Open",
    duration: 2.8,
  },
  {
    id: "shot_ms9xuund_46i9",
    pos: [2.6087530618867283, 45.862048037744884, 1.0042724433514383],
    look: [-0.8786326874622566, 44.491057177317785, -0.4810270332130482],
    label: "Select stage",
    duration: 2.4,
  },
];

/** Final look = stage center (heroes stand here). */
export const SELECT_STAGE_CENTER = {
  x: -0.8786326874622566,
  y: 44.491057177317785,
  z: -0.4810270332130482,
} as const;

/**
 * @deprecated 2026-08-04 — heroes no longer stand on a floating X-line stage.
 * Deck stations live in `islandsDeckStations.ts` (greens 1–4 on The Grudge hull).
 */
export const SELECT_SLOT_X = [-2.05, -0.68, 0.68, 2.05] as const;
