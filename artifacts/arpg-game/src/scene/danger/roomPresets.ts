/** Danger Room environment presets — holo / foundry / colosseum. */

export type RoomPresetId = "holo" | "foundry" | "colosseum";

export interface AccentLight {
  color: number;
  intensity: number;
  pos: [number, number, number];
  distance: number;
}

export interface RoomPreset {
  id: RoomPresetId;
  name: string;
  blurb: string;
  floorColor: number;
  floorMetalness: number;
  floorRoughness: number;
  showTiles: boolean;
  tileColor: number;
  gridOpacity: number;
  gridColor1: number;
  gridColor2: number;
  wallColor: number;
  ceilColor: number;
  pillarColor: number;
  pillarGlowColor: number;
  accents: AccentLight[];
  fogColor: string;
  fogNear: number;
  fogFar: number;
  background: string;
}

export const ROOM_PRESETS: Record<RoomPresetId, RoomPreset> = {
  holo: {
    id: "holo",
    name: "Holo Grid",
    blurb: "Classic holographic training chamber — blue grid and neon pillars.",
    floorColor: 0x0c1018,
    floorMetalness: 0.7,
    floorRoughness: 0.45,
    showTiles: true,
    tileColor: 0x18406b,
    gridOpacity: 0.45,
    gridColor1: 0x3aa0ff,
    gridColor2: 0x14304d,
    wallColor: 0x10151e,
    ceilColor: 0x0a0d14,
    pillarColor: 0x1a2230,
    pillarGlowColor: 0x4fc3ff,
    accents: [
      { color: 0x2a78d0, intensity: 2, pos: [0, 6, -10], distance: 40 },
      { color: 0x3aa0ff, intensity: 1.4, pos: [-10, 5, 6], distance: 36 },
      { color: 0x3aa0ff, intensity: 1.4, pos: [10, 5, 6], distance: 36 },
    ],
    fogColor: "#05070c",
    fogNear: 22,
    fogFar: 46,
    background: "#060912",
  },
  foundry: {
    id: "foundry",
    name: "Foundry",
    blurb: "Industrial bay — rusted steel, warm spots, smoky haze.",
    floorColor: 0x1a1714,
    floorMetalness: 0.5,
    floorRoughness: 0.8,
    showTiles: false,
    tileColor: 0x000000,
    gridOpacity: 0,
    gridColor1: 0x000000,
    gridColor2: 0x000000,
    wallColor: 0x23201c,
    ceilColor: 0x16130f,
    pillarColor: 0x2b2620,
    pillarGlowColor: 0xff8a3d,
    accents: [
      { color: 0xff8a3d, intensity: 2.2, pos: [0, 7, -8], distance: 34 },
      { color: 0xffb24d, intensity: 1.2, pos: [-11, 4, 8], distance: 26 },
      { color: 0xff6a1e, intensity: 1, pos: [11, 3, -10], distance: 24 },
    ],
    fogColor: "#140d08",
    fogNear: 16,
    fogFar: 38,
    background: "#180f09",
  },
  colosseum: {
    id: "colosseum",
    name: "Colosseum",
    blurb: "Eternal stone arena — Meshy colosseum map with torchlit sand and columns.",
    floorColor: 0xb39a6e,
    floorMetalness: 0,
    floorRoughness: 1,
    showTiles: false,
    tileColor: 0x000000,
    gridOpacity: 0,
    gridColor1: 0x000000,
    gridColor2: 0x000000,
    wallColor: 0x6b6253,
    ceilColor: 0x3a342b,
    pillarColor: 0xa89878,
    pillarGlowColor: 0xffcf8a,
    accents: [
      { color: 0xffe8c8, intensity: 3.2, pos: [0, 12, 0], distance: 72 },
      { color: 0xffb24d, intensity: 2.2, pos: [-14, 6, -14], distance: 48 },
      { color: 0xffb24d, intensity: 2.2, pos: [14, 6, -14], distance: 48 },
      { color: 0xffcf8a, intensity: 1.4, pos: [0, 4, 16], distance: 40 },
    ],
    fogColor: "#4a3820",
    fogNear: 48,
    fogFar: 120,
    background: "#6b5530",
  },
};

export const ROOM_PRESET_LIST = Object.values(ROOM_PRESETS);