/**
 * Warlords era playground SSOT
 * Source mesh: D:\Games\Models\scene (2).glb (airship + islands + water + 3 pirates)
 * Camera metadata: project (2).json (deck) · project (3).json (cabin)
 * Fat env lives on assets CDN (Pages 25MiB cannot hold ~95MB bake)
 * NPCs: embedded char1_* from bake, Meshy toon lords as fallback
 */
/** Bump to force clients past sticky GLB / CDN caches */
export const SCENE_ASSET_CACHE_V = "20260911-scene2-playground";

/** Full playground bake — R2 CDN (see scripts/bake-warlords-era-scene.mjs) */
export const WARLORDS_ERA_CDN_ENV =
  "https://assets.grudge-studio.com/assets/world/airship/warlords_era_scene.glb";

export const WARLORDS_ERA_CONFIG = {
  id: "warlords_era_playground",
  title: "The Grudge",
  era: "warlords" as const,
  maxSlots: 4,
  /**
   * Prefer CDN full scene(2) bake (islands + water + palms + embedded pirates).
   * Fallbacks: hull → airship → thin Pages stub (old 1.5MB opener-shaped bake).
   */
  envUrl: `${WARLORDS_ERA_CDN_ENV}?v=${SCENE_ASSET_CACHE_V}`,
  envFallback: `/assets/world/airship/warlords_airship_hull.glb?v=${SCENE_ASSET_CACHE_V}`,
  /** Last-resort thin Pages stub / legacy */
  envHullFallback: `/assets/world/airship/warlords_era_scene.glb?v=${SCENE_ASSET_CACHE_V}`,
  manifestUrl: `/assets/world/airship/warlords_era_manifest.json?v=${SCENE_ASSET_CACHE_V}`,
  sourceGlb: "D:/Games/Models/scene (2).glb",
  /** Camera SSOT keys — runtime asserts scene mode matches */
  deckCameraSsot: "project2" as const,
  cabinCameraSsot: "project3" as const,
  /** Deck mesh anchors (Sketchfab / project export names) */
  deckMeshes: {
    wheel: "Cube063_65",
    stairsA: "Cube012_8",
    stairsB: "Cube001_9",
    deckToWheel: "Cube029_30",
    stairsMid: "Cube011_7",
    captainEntry: "Cube005_2",
  } as const,
  /** 4 grudge6 hero slot anchors (same as deck path graph) */
  slotOrder: ["wheel", "deckToWheel", "stairsMid", "captainEntry"] as const,
  /** Captain quarters = create new grudge6 hero */
  captainCreateAnchor: "captainEntry" as const,
  /** SI */
  humanHeightM: 1.8,
  pirateLordHeightM: 2.0,
  deckTargetLengthM: 22,
  /** Cinema FOV — project (4).json Camera.fov = 42 (SSOT) */
  vfovDeg: 42,
  orbitRadiusMin: 10,
  orbitRadiusMax: 36,
  orbitHeightMin: 3.0,
  orbitHeightMax: 14,
} as const;

export type DeckMeshId = keyof typeof WARLORDS_ERA_CONFIG.deckMeshes;

export const SLOT_META = [
  { id: "slot1", label: "Hero 1", role: "Select · enter play" },
  { id: "slot2", label: "Hero 2", role: "Select · enter play" },
  { id: "slot3", label: "Hero 3", role: "Select · enter play" },
  {
    id: "slot4",
    label: "Hero 4",
    role: "Empty → Captain quarters create",
  },
] as const;

/** Captain's quarters interior for Foundry create */
export const CAPTAINS_CABIN_URL = "/assets/world/airship/captains_cabin.glb";
