/**
 * Warlords era 4-character scene SSOT — from D:\Games\Models\project (2).json
 * Env mesh: D:\Games\Models\scene (2).glb
 * NPCs: Meshy toon zips (racalvintoon / cptjohnwaynetoon / scourgefaithtoon)
 * Baked by scripts/bake-warlords-era-scene.mjs
 */
export const WARLORDS_ERA_CONFIG = {
  id: "warlords_era_4slot",
  title: "The Grudge",
  era: "warlords" as const,
  maxSlots: 4,
  /** Primary env — scene (2).glb copy (non-meshopt preferred for bare GLTFLoader) */
  envUrl: "/assets/world/airship/warlords_era_scene.glb",
  envFallback: "/assets/world/airship/warlords_crew_scene.glb",
  /** Last-resort hull if bake missing */
  envHullFallback: "/assets/world/airship/airship.glb",
  manifestUrl: "/assets/world/airship/warlords_era_manifest.json",
  sourceGlb: "D:/Games/Models/scene (2).glb",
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
  /** Cinema — wider FOV to keep airship + sky + deck crew in one frame */
  vfovDeg: 48,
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
