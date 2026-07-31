/**
 * grudge6 race kit runtime — Unity Toon_RTS parity for web browsers.
 *
 * Pipeline (mandatory order):
 *   1. Load race KIT (local FBX preferred for learning; CDN GLB/FBX for prod)
 *   2. unifySkeletons + face +Z + fit ~1.8 m + feet ground
 *   3. Bind race atlas (sRGB, flipY=false)
 *   4. EquipmentManager.catalog → hide all → apply mesh_ids / loadout
 *   5. Optional idle mixer
 *
 * Never swap whole models for equipment — visibility only.
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { resolveAssetUrl, createTextureLoader } from "./assetBase";
import { normalizeCharacterGroup } from "./loadCharacter";
import { RACE_ASSETS, type RaceId } from "./raceAssets";
import { getPreset, type PresetId } from "./gearPresets";
import {
  EquipmentManager,
  prefixForRace,
  type EquipLoadout,
  type MeshIdApplyResult,
} from "./equipmentManager";

export const HUMAN_HEIGHT_M = 1.8;

export interface RaceKitUrls {
  /** Primary model candidates (local first for learning). */
  models: string[];
  texture: string;
  prefix: string;
  raceId: RaceId;
}

/** CDN + local candidates for a race kit (learn local, ship CDN). */
export function raceKitUrls(raceId: RaceId, cdn = "https://assets.grudge-studio.com"): RaceKitUrls {
  const asset = RACE_ASSETS[raceId];
  const prefix = prefixForRace(raceId);
  const short: Record<RaceId, string> = {
    barbarians: "barbarian",
    dwarves: "dwarf",
    "high-elves": "high_elf",
    orcs: "orc",
    undead: "undead",
    "western-kingdoms": "human",
  };
  const code = prefix.replace(/_$/, "");
  return {
    raceId,
    prefix,
    texture: asset.textureUrl,
    models: [
      // Local Foundry public tree (best for learning / offline)
      asset.modelUrl,
      asset.modelUrl.replace(/\.FBX$/i, ".glb"),
      // CDN race GLBs (known live)
      `${cdn}/models/races/${short[raceId]}.glb`,
      // CDN grudge6 modular kits
      `${cdn}/models/grudge6/${code}_Characters_customizable.glb`,
      `${cdn}/models/grudge6/races/${code}_Characters.fbx`,
      `${cdn}/models/grudge6/races/${code}_Characters.glb`,
    ],
  };
}

export interface LoadedRaceKit {
  root: THREE.Group;
  raceId: RaceId;
  prefix: string;
  equipment: EquipmentManager;
  mixer: THREE.AnimationMixer | null;
  meshNames: string[];
  sourceUrl: string;
  heightM: number;
  lastEquip?: MeshIdApplyResult;
}

async function loadModelUrl(url: string): Promise<{ root: THREE.Group; clips: THREE.AnimationClip[] }> {
  if (/\.glb|\.gltf/i.test(url)) {
    const gltf = await new GLTFLoader().loadAsync(url);
    return { root: gltf.scene as THREE.Group, clips: gltf.animations ?? [] };
  }
  const fbx = await new FBXLoader().loadAsync(url);
  return { root: fbx as THREE.Group, clips: fbx.animations ?? [] };
}

/** Bind race atlas (Unity PSD embeds → webp). Body + gear share atlas on Toon RTS kits. */
export function applyRaceAtlas(root: THREE.Object3D, textureUrl: string): THREE.Texture {
  const tex = createTextureLoader().load(resolveAssetUrl(textureUrl));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    color: 0xffffff,
    metalness: 0.05,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });

  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)) return;
    // Skip pure bone helpers
    if (!node.name) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    const hasMap = mats.some((m) => m && (m as THREE.MeshStandardMaterial).map);
    // Always rebind atlas for equippable / body parts (Unity FBX embeds PSD)
    node.material = mat;
    void hasMap;
  });

  return tex;
}

/**
 * Load race kit with Unity-parity equip ready.
 * Tries local assets first, then CDN candidates.
 */
export async function loadRaceKit(
  raceId: RaceId,
  opts: {
    targetHeight?: number;
    applyAtlas?: boolean;
    unarmed?: boolean;
    presetId?: PresetId;
    meshIds?: string[];
    loadout?: EquipLoadout;
    cdn?: string;
  } = {},
): Promise<LoadedRaceKit> {
  const urls = raceKitUrls(raceId, opts.cdn);
  const targetH = opts.targetHeight ?? HUMAN_HEIGHT_M;
  let lastErr: unknown = null;

  for (const raw of urls.models) {
    const url = raw.startsWith("http") ? raw : resolveAssetUrl(raw);
    try {
      const { root, clips } = await loadModelUrl(url);
      root.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
        }
      });

      normalizeCharacterGroup(root, { targetHeight: targetH });

      if (opts.applyAtlas !== false) {
        try {
          applyRaceAtlas(root, urls.texture);
        } catch (e) {
          console.warn("[grudge6Runtime] atlas bind failed", e);
        }
      }

      const equipment = new EquipmentManager(urls.prefix);
      equipment.catalog(root);

      let lastEquip: MeshIdApplyResult | undefined;
      if (opts.meshIds?.length) {
        lastEquip = equipment.applyMeshIds(opts.meshIds);
      } else if (opts.loadout) {
        equipment.applyLoadout(opts.loadout);
      } else if (opts.unarmed || opts.presetId === "unarmed") {
        lastEquip = equipment.applyVisibleMeshNames(
          getPreset(raceId, "unarmed").visibleMeshes,
        );
      } else if (opts.presetId) {
        lastEquip = equipment.applyVisibleMeshNames(
          getPreset(raceId, opts.presetId).visibleMeshes,
        );
      } else {
        equipment.ensureBaseArmorVisible();
      }

      // Re-ground after equip (bbox changed)
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      root.position.y -= box.min.y;

      const mixer = clips.length ? new THREE.AnimationMixer(root) : null;
      if (mixer && clips[0]) {
        const idle =
          clips.find((c) => /idle/i.test(c.name)) ||
          clips.find((c) => /stand|breath/i.test(c.name)) ||
          clips[0];
        if (idle) {
          const a = mixer.clipAction(idle);
          a.setLoop(THREE.LoopRepeat, Infinity);
          a.play();
        }
      }

      const meshNames: string[] = [];
      root.traverse((n) => {
        if ((n instanceof THREE.Mesh || n instanceof THREE.SkinnedMesh) && n.name) {
          meshNames.push(n.name);
        }
      });

      return {
        root,
        raceId,
        prefix: urls.prefix,
        equipment,
        mixer,
        meshNames,
        sourceUrl: url,
        heightM: targetH,
        lastEquip,
      };
    } catch (e) {
      lastErr = e;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error(`[grudge6Runtime] failed to load race kit ${raceId}`);
}

/** Map fleet / prefab race slug → character-kit RaceId. */
export function fleetRaceToKitId(raceId: string): RaceId {
  const r = raceId.toLowerCase().replace(/[^a-z]/g, "");
  if (r.includes("barb")) return "barbarians";
  if (r.includes("dwarf")) return "dwarves";
  if (r.includes("elf") || r.includes("highelf")) return "high-elves";
  if (r.includes("orc")) return "orcs";
  if (r.includes("undead") || r === "ud") return "undead";
  return "western-kingdoms";
}
