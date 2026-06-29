/**
 * Per-race alignment for the procedural face overlay (eyes / brows / mouth).
 *
 * The Toon_RTS heads bake a 3/4 painted face into the atlas; the overlay must
 * sit on the head bone's forward-facing eye band, not a single global offset.
 * Values are in head-height fractions (see FaceOverlay.tsx).
 *
 * Tuned from each race's bare head mesh (BFS-canonical Bip001_Head, same fit as
 * Scene.tsx): front-face upper band for eye-socket placement.
 */
export interface FaceOverlayPreset {
  offsetY: number;
  offsetZ: number;
  faceScale: number;
  faceYaw: number;
  facePitch: number;
}

export const FACE_OVERLAY_PRESETS: Record<string, FaceOverlayPreset> = {
  barbarians: {
    offsetY: 0.34,
    offsetZ: 0.36,
    faceScale: 0.55,
    faceYaw: 0,
    facePitch: 0,
  },
  dwarves: {
    offsetY: 0.22,
    offsetZ: 0.36,
    faceScale: 0.58,
    faceYaw: 0,
    facePitch: 0,
  },
  elves: {
    offsetY: 0.30,
    offsetZ: 0.36,
    faceScale: 0.56,
    faceYaw: 0,
    facePitch: 0,
  },
  "western-kingdoms": {
    offsetY: 0.32,
    offsetZ: 0.36,
    faceScale: 0.55,
    faceYaw: 0,
    facePitch: 0,
  },
  undead: {
    offsetY: 0.28,
    offsetZ: 0.36,
    faceScale: 0.56,
    faceYaw: 0,
    facePitch: 0,
  },
};

const FALLBACK: FaceOverlayPreset = {
  offsetY: 0.30,
  offsetZ: 0.36,
  faceScale: 0.56,
  faceYaw: 0,
  facePitch: 0,
};

export function faceOverlayPresetForRace(raceId: string): FaceOverlayPreset {
  return FACE_OVERLAY_PRESETS[raceId] ?? FALLBACK;
}