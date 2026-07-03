/* ============================================================================
 * Live fleet + catalog truth for the Foundation Codex (/game/ overview).
 * Pulls models.grudge-studio.com manifest + CDN anim-manifest; compares against
 * the authored ANIM_LIBRARY in @workspace/game-content.
 * ========================================================================== */

import {
  ANIM_LIBRARY,
  ANIM_LIBRARY_BAKED,
  CLASSES,
  HARVEST_TOOLS,
  WEAPON_SKILL_TREES,
} from "@workspace/game-content";
import {
  ANIM_PACK_CLIPS,
  RACE_ASSETS,
  SPRINT_CLIP,
  getPreset,
  resolveAssetUrl,
} from "@workspace/character-kit";
import { CANONICAL_GRUDGE6_RACES, type Model3DField } from "@/lib/model3dBridge";
import type { RaceId } from "@workspace/character-kit";

export interface BakedClipEntry {
  rel: string;
  category: string;
  name: string;
  duration: number;
  tracks: number;
}

export interface AnimManifestTruth {
  generatedAt?: string;
  count: number;
  clips: BakedClipEntry[];
  source: "cdn" | "unavailable";
  error?: string;
}

export interface ManifestRaceTruth {
  apiId: string;
  kitId: RaceId;
  label: string;
  factionId: string;
  factionName: string;
  factionColor: string;
  prefix: string;
  skeletonType: string;
  modelUrl: string;
  format: string;
  equipmentCount: number;
  fbxUrl: string;
  unarmedMeshes: string[];
}

export interface ModelsManifestTruth {
  version?: string;
  generatedAt?: string;
  factions: number;
  races: ManifestRaceTruth[];
  totalEquipment: number;
  source: "api" | "unavailable";
  error?: string;
}

/** Clips the /world runtime actually loads for locomotion packs + sprint. */
export const GAME_WIRED_CLIP_PATHS: ReadonlySet<string> = new Set([
  ...Object.values(ANIM_PACK_CLIPS).flatMap((p) => [p.idle, p.walk, p.run, p.attack]),
  SPRINT_CLIP,
]);

export function catalogAnimStats() {
  const catalog = ANIM_LIBRARY.length;
  const withBakedPath = ANIM_LIBRARY_BAKED.length;
  const placeholders = catalog - withBakedPath;
  const wiredInCatalog = ANIM_LIBRARY_BAKED.filter((a) =>
    GAME_WIRED_CLIP_PATHS.has(a.baked as string),
  ).length;
  return { catalog, withBakedPath, placeholders, wiredInCatalog };
}

export function animStatsFromManifest(manifest: AnimManifestTruth | null) {
  const cat = catalogAnimStats();
  const onCdn = manifest?.count ?? 0;
  const wiredOnCdn = manifest
    ? manifest.clips.filter((c) => GAME_WIRED_CLIP_PATHS.has(c.rel)).length
    : 0;
  const catalogOnCdn = manifest
    ? ANIM_LIBRARY_BAKED.filter((a) => manifest.clips.some((c) => c.rel === a.baked)).length
    : 0;
  const pendingUpload = Math.max(0, cat.withBakedPath - catalogOnCdn);
  return { ...cat, onCdn, wiredOnCdn, catalogOnCdn, pendingUpload };
}

export async function fetchAnimManifest(): Promise<AnimManifestTruth> {
  try {
    const res = await fetch(resolveAssetUrl("/anims/baked/anim-manifest.json"));
    if (!res.ok) throw new Error(`CDN HTTP ${res.status}`);
    const data = (await res.json()) as {
      generatedAt?: string;
      count?: number;
      clips?: BakedClipEntry[];
    };
    const clips = data.clips ?? [];
    return {
      generatedAt: data.generatedAt,
      count: data.count ?? clips.length,
      clips,
      source: "cdn",
    };
  } catch (err) {
    return {
      count: 0,
      clips: [],
      source: "unavailable",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

type RawManifest = {
  version?: string;
  generatedAt?: string;
  factions?: Record<
    string,
    {
      name: string;
      color?: string;
      races?: Record<
        string,
        {
          name: string;
          prefix: string;
          model?: string;
          format?: string;
          skeletonType?: string;
          equipment?: unknown[];
        }
      >;
    }
  >;
};

export async function fetchModelsManifest(): Promise<ModelsManifestTruth> {
  try {
    const res = await fetch("/api/manifest");
    if (!res.ok) throw new Error(`Manifest HTTP ${res.status}`);
    const data = (await res.json()) as RawManifest;
    const races: ManifestRaceTruth[] = [];
    let totalEquipment = 0;

    for (const [factionId, faction] of Object.entries(data.factions ?? {})) {
      for (const [apiId, race] of Object.entries(faction.races ?? {})) {
        const canon = CANONICAL_GRUDGE6_RACES.find((r) => r.apiId === apiId);
        const kitId = canon?.kitId ?? ("barbarians" as RaceId);
        const asset = RACE_ASSETS[kitId];
        const eq = race.equipment?.length ?? 0;
        totalEquipment += eq;
        races.push({
          apiId,
          kitId,
          label: canon?.label ?? race.name,
          factionId,
          factionName: faction.name,
          factionColor: faction.color ?? "#888",
          prefix: race.prefix,
          skeletonType: race.skeletonType ?? "bip001",
          modelUrl: race.model ?? "",
          format: race.format ?? "glb",
          equipmentCount: eq,
          fbxUrl: asset?.modelUrl ?? "",
          unarmedMeshes: getPreset(kitId, "unarmed").visibleMeshes,
        });
      }
    }

    const order = new Map(CANONICAL_GRUDGE6_RACES.map((r, i) => [r.apiId, i]));
    races.sort(
      (a, b) => (order.get(a.apiId as (typeof CANONICAL_GRUDGE6_RACES)[number]["apiId"]) ?? 99) -
        (order.get(b.apiId as (typeof CANONICAL_GRUDGE6_RACES)[number]["apiId"]) ?? 99),
    );

    return {
      version: data.version,
      generatedAt: data.generatedAt,
      factions: Object.keys(data.factions ?? {}).length,
      races,
      totalEquipment,
      source: "api",
    };
  } catch (err) {
    return {
      factions: 0,
      races: CANONICAL_GRUDGE6_RACES.map((r) => ({
        apiId: r.apiId,
        kitId: r.kitId,
        label: r.label,
        factionId: "—",
        factionName: "—",
        factionColor: RACE_ASSETS[r.kitId]?.color ?? "#888",
        prefix: RACE_ASSETS[r.kitId]?.abbr ?? "",
        skeletonType: "bip001",
        modelUrl: "",
        format: "fbx",
        equipmentCount: 0,
        fbxUrl: RACE_ASSETS[r.kitId]?.modelUrl ?? "",
        unarmedMeshes: getPreset(r.kitId, "unarmed").visibleMeshes,
      })),
      totalEquipment: 0,
      source: "unavailable",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export const STATIC_CODEX = {
  classes: CLASSES.length,
  weaponTrees: WEAPON_SKILL_TREES.length,
  harvestTools: HARVEST_TOOLS.length,
  canonicalRaces: CANONICAL_GRUDGE6_RACES.length,
  renderPipeline: "grudge6" as Model3DField["renderPipeline"],
};