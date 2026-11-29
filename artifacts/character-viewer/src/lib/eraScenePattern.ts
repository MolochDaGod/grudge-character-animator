/**
 * Warlords-era scene pattern SSOT — one scene done right so other eras copy it.
 *
 * Pattern layers:
 *   1. SCENE RUNTIME  — openable 3D surface (Foundry cinema / client /heroes)
 *   2. IDENTITY/DB    — Railway UUID characters, era=warlords, grudge6 model3d
 *   3. ASSETS         — R2 CDN baked kits + ObjectStore defs (never local-only)
 *   4. PREFAB QUALITY — SI scale, sRGB, idle/walk loco, path graph, HUD chrome
 *   5. FORGE EDIT     — automate import → meshopt → R2 → scene entity
 *   6. DEPLOY         — CF Pages Foundry · Vercel client · R2 assets
 */

/** Canonical era id for this pattern template. */
export const PATTERN_ERA = "warlords" as const;

/** Scene product ids used across Foundry + client + Forge. */
export const WARLORDS_SCENE = {
  id: "warlords_grudge_airship",
  title: "The Grudge",
  era: PATTERN_ERA,
  /** Character Foundry hub (4-slot cinema) */
  hubPath: "/?era=warlords",
  /** Create surface */
  foundryPath: "/foundry?era=warlords",
  /** Open as pure scene (minimal chrome) */
  scenePath: "/scene/warlords",
  /** Client roster cinema (same pattern) */
  clientPath: "https://client.grudge-studio.com/heroes",
  /** Primary environment GLB — project (2).json bake (Pages same-origin) */
  envGlb: "https://assets.grudge-studio.com/assets/world/airship/warlords_era_scene.glb",
  envGlbAlias: "/assets/world/airship/warlords_crew_scene.glb",
  envGlbCdn:
    "https://assets.grudge-studio.com/models/warlords/foundry/warlords_crew_scene.glb",
  manifest: "/assets/world/airship/warlords_era_manifest.json",
  sourceProject: "D:/Games/Models/project (2).json",
  /** grudge6 race kit prefixes (Toon RTS SSOT) */
  raceKits: ["WK_", "BRB_", "ELF_", "DWF_", "ORC_", "UD_"] as const,
  maxSlots: 4,
  /** Deck pathfinding mesh anchors (Sketchfab export names) */
  deckMeshes: {
    wheel: "Cube063_65",
    stairsA: "Cube012_8",
    stairsB: "Cube001_9",
    deckToWheel: "Cube029_30",
    stairsMid: "Cube011_7",
    captainEntry: "Cube005_2",
  },
  /** HUD contract */
  hud: {
    topCircles: 4,
    title: "THE GRUDGE",
    playHandoff: "client.grudge-studio.com + characterId + from=gcs",
  },
} as const;

/** Game-ready prefab quality gates (must pass before “deployed asset”). */
export const PREFAB_QUALITY_GATES = [
  "uuid_stable", // Railway character id or asset registry id
  "si_height_1_8m", // fitCharacterHeight / PLAYER_HEIGHT_M
  "srgb_maps", // texture.colorSpace = SRGB
  "loco_idle_walk", // clips present for pathfinding AI
  "root_motion_stripped", // deck AI owns XZ
  "feet_grounded", // box.min.y → 0 after fit
  "shadows_cast_receive",
  "era_tag_warlords",
  "cdn_or_pages_url", // not blob: only, not replit
] as const;

export type PrefabQualityGate = (typeof PREFAB_QUALITY_GATES)[number];

/** Forge automation steps (streamlined import → production). */
export const FORGE_AUTOMATION_PIPELINE = [
  {
    id: "import",
    label: "Import FBX/GLB/ZIP",
    tool: "Forge AssetDropZone / grudge-asset-convert",
    out: "raw mesh in editor",
  },
  {
    id: "convert",
    label: "Bake meshopt + WebP",
    tool: "assetConverter.ts / grudge-convert",
    out: "production GLB",
  },
  {
    id: "quality",
    label: "Prefab quality gates",
    tool: PREFAB_QUALITY_GATES.join(", "),
    out: ".meta.json + checklist",
  },
  {
    id: "register",
    label: "UUID + D1/ObjectStore index",
    tool: "asset registry / ObjectStore",
    out: "stable asset uuid + r2_key",
  },
  {
    id: "upload",
    label: "R2 CDN deploy",
    tool: "wrangler r2 / upload-pack",
    out: "assets.grudge-studio.com/...",
  },
  {
    id: "scene_bind",
    label: "Bind to era scene slots",
    tool: "Foundry cinema / client /heroes / .gfscene entity",
    out: "spawnable prefab in Warlords airship",
  },
  {
    id: "hud_handoff",
    label: "HUD + character handoff",
    tool: "4-circle select · characterId UUID · Railway",
    out: "play destinations with from=gcs",
  },
] as const;

/** Database share contract for era scenes. */
export const ERA_DB_SHARE = {
  playerState: "Railway Postgres grudge-api-production",
  characterUuid: "characters.id (UUID)",
  eraField: "gameEra | model3d.gameEra = warlords",
  accountScope: "grudge_id / grudge_account_id",
  definitions: "ObjectStore JSON (items, recipes) — not player DB",
  binaries: "R2 assets.grudge-studio.com",
  localCacheOnly: [
    "grudge_active_character",
    "gruda_active_character_{account}",
    "grudge.selectedCharacterByEra",
  ],
} as const;

/** Production Forge editor (interactive Three.js + deploy) — not the desktop secondary. */
export const FORGE_STUDIO_URL = "https://forge.grudge-studio.com";

/** Deep links Forge / fleet tools can open. */
export function warlordsSceneOpenUrl(opts?: {
  origin?: string;
  embed?: boolean;
  studio?: boolean;
}): string {
  const origin =
    opts?.origin ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://character.grudge-studio.com");
  const u = new URL(WARLORDS_SCENE.scenePath, origin);
  u.searchParams.set("era", PATTERN_ERA);
  if (opts?.embed) u.searchParams.set("embed", "1");
  if (opts?.studio) u.searchParams.set("studio", "1");
  return u.toString();
}

/**
 * Open real Grudge Studio Forge in edit mode for The Grudge / Warlords scene.
 * Full interactive editor + game deploy pipeline (forge.grudge-studio.com).
 */
export function warlordsForgeEditUrl(opts?: {
  glb?: string;
  returnTo?: string;
}): string {
  const u = new URL(FORGE_STUDIO_URL);
  u.searchParams.set("edit", "1");
  u.searchParams.set("mode", "edit");
  u.searchParams.set("era", PATTERN_ERA);
  u.searchParams.set("sceneId", WARLORDS_SCENE.id);
  u.searchParams.set("from", "character-foundry");
  const glb = opts?.glb || WARLORDS_SCENE.envGlbCdn;
  if (glb) u.searchParams.set("glb", glb);
  if (opts?.returnTo) u.searchParams.set("returnTo", opts.returnTo);
  else if (typeof window !== "undefined") {
    u.searchParams.set("returnTo", window.location.href);
  }
  return u.toString();
}

export function warlordsFoundryCreateUrl(slot?: number, origin?: string): string {
  const base =
    origin ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://character.grudge-studio.com");
  const u = new URL("/foundry", base);
  u.searchParams.set("era", PATTERN_ERA);
  if (slot != null) u.searchParams.set("slot", String(slot));
  return u.toString();
}

/** Parse scene-open query flags. */
export function parseSceneOpenFlags(search?: string): {
  sceneMode: boolean;
  embed: boolean;
  studio: boolean;
  era: string;
} {
  const q =
    typeof search === "string"
      ? new URLSearchParams(search)
      : typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
  const scene =
    q.get("scene") === "1" ||
    q.get("scene") === "open" ||
    q.get("embed") === "1" ||
    (typeof window !== "undefined" &&
      /\/scene(\/|$)/.test(window.location.pathname));
  return {
    sceneMode: scene,
    embed: q.get("embed") === "1",
    studio: q.get("studio") === "1",
    era: q.get("era") || PATTERN_ERA,
  };
}

/**
 * Minimal .gfscene-compatible descriptor so Forge can open Warlords airship
 * as a known scene template (automation handoff).
 */
export function warlordsSceneDescriptor() {
  return {
    schema: "grudge.gfscene.handoff/v1",
    id: WARLORDS_SCENE.id,
    title: WARLORDS_SCENE.title,
    era: WARLORDS_SCENE.era,
    environment: {
      glb: WARLORDS_SCENE.envGlb,
      glbCdn: WARLORDS_SCENE.envGlbCdn,
      camera: "drone_inside_skybox",
      pathfinding: "deck_graph_mesh_anchors",
      motors: "fans_inside_tubes",
    },
    slots: WARLORDS_SCENE.maxSlots,
    characterPipeline: "grudge6",
    raceKits: [...WARLORDS_SCENE.raceKits],
    qualityGates: [...PREFAB_QUALITY_GATES],
    forgeAutomation: FORGE_AUTOMATION_PIPELINE.map((s) => s.id),
    openUrls: {
      scene: WARLORDS_SCENE.scenePath,
      foundry: WARLORDS_SCENE.foundryPath,
      hub: WARLORDS_SCENE.hubPath,
      client: WARLORDS_SCENE.clientPath,
      forge: "https://forge.grudge-studio.com",
    },
    db: ERA_DB_SHARE,
  };
}
