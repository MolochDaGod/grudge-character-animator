/**
 * Load grudge6 race kits / class prefabs for Foundry airship cinema (SI 1.8 m).
 *
 * Create preview rules:
 *   1. Race only (or unarmed/harvest) → race kit + unarmed gear preset
 *   2. Race + class → 24-hero prefab starting kit (mesh visibility from prefabVisuals)
 *   3. Prefer baked prefab GLB when present on CDN, else race modular + mesh filter
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import {
  PREFABS,
  prefabBakedGlbUrl,
  prefabVisual,
  type PrefabCharacter,
  type PrefabRaceId,
} from "@workspace/game-content";
import {
  EquipmentManager,
  getPreset,
  prefixForRace,
  type RaceId,
} from "@workspace/character-kit";
import { RACES } from "../../types/races";
import { assetUrl, ASSET_CDN } from "../../config/assets";
import {
  fitGrudge6Hero,
  reGroundAfterAnimSample,
  HUMAN_HEIGHT_M,
} from "../../lib/siCharacterFit";
import { createGltfLoader } from "../../lib/gltfLoader";

const fbxLoader = new FBXLoader();
const texLoader = new THREE.TextureLoader();

export interface FoundryCrewHero {
  id: string;
  name: string;
  raceId?: string;
  classId?: string;
  level?: number;
  avatarUrl?: string | null;
  /** Optional model3d path from Railway user save */
  modelPath?: string | null;
  /** Canonical 24-hero prefab slug (class kit) */
  prefabId?: string | null;
  /** Force unarmed mesh even if class is set (harvest / race-only preview) */
  unarmed?: boolean;
}

export interface LoadedCrew {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  heightM: number;
}

/** Map fleet race ids → viewer race folder ids */
export function mapRaceToViewerId(raceId?: string): string {
  const r = (raceId || "human").toLowerCase().replace(/[^a-z]/g, "");
  if (r.includes("barb") || r === "brb") return "barbarians";
  if (r.includes("dwarf") || r === "dwf") return "dwarves";
  if (r.includes("elf") || r === "elf" || r.includes("highelf")) return "high-elves";
  if (r.includes("orc")) return "orcs";
  if (r.includes("undead") || r === "ud") return "undead";
  if (r.includes("human") || r === "wk" || r.includes("western")) return "western-kingdoms";
  const hit = RACES.find((x) => x.id.includes(r) || r.includes(x.abbr.toLowerCase()));
  return hit?.id ?? "western-kingdoms";
}

/** Normalize API / UI class ids onto prefab class ids. */
export function normalizePrefabClassId(classId?: string | null): string | null {
  if (!classId) return null;
  const c = classId.toLowerCase();
  if (c === "worg" || c === "worge") return "worge";
  if (c === "warrior" || c === "mage" || c === "ranger") return c;
  return c;
}

/** Look up the 24-hero starting prefab for race × class. */
export function prefabForRaceClass(
  raceId?: string | null,
  classId?: string | null,
): PrefabCharacter | null {
  if (!raceId || !classId) return null;
  const race = raceId.toLowerCase().replace(/[^a-z]/g, "") as PrefabRaceId;
  const cls = normalizePrefabClassId(classId);
  if (!cls) return null;
  // Map fleet race aliases
  const raceMap: Record<string, PrefabRaceId> = {
    human: "human",
    westernkingdoms: "human",
    wk: "human",
    barbarian: "barbarian",
    barbarians: "barbarian",
    brb: "barbarian",
    dwarf: "dwarf",
    dwarves: "dwarf",
    dwf: "dwarf",
    elf: "elf",
    highelves: "elf",
    highelf: "elf",
    orc: "orc",
    orcs: "orc",
    undead: "undead",
    ud: "undead",
  };
  const prefabRace = raceMap[race] ?? (race as PrefabRaceId);
  return (
    (PREFABS as PrefabCharacter[]).find(
      (p: PrefabCharacter) => p.raceId === prefabRace && p.classId === cls,
    ) ?? null
  );
}

/**
 * Completed Warlords-era grudge6 kits — local Foundry public assets first,
 * then R2 CDN. Easy to find: same WK_/BRB_/ELF_/DWF_/ORC_/UD_ names as Toon RTS.
 */
function raceLoadCandidates(raceId: string, modelUrl: string): string[] {
  const CDN = ASSET_CDN;
  const map: Record<string, string[]> = {
    "western-kingdoms": [
      "/assets/western-kingdoms/models/characters/WK_Characters_customizable.FBX",
      `${CDN}/models/races/human.glb`,
      `${CDN}/models/grudge6/WK_Characters_customizable.glb`,
      `${CDN}/grudge6/WK_Characters_customizable.glb`,
    ],
    barbarians: [
      "/assets/barbarians/models/characters/BRB_Characters_customizable.FBX",
      `${CDN}/models/races/barbarian.glb`,
      `${CDN}/models/grudge6/BRB_Characters_customizable.glb`,
    ],
    dwarves: [
      "/assets/dwarves/models/characters/DWF_Characters_customizable.FBX",
      `${CDN}/models/races/dwarf.glb`,
      `${CDN}/models/grudge6/DWF_Characters_customizable.glb`,
    ],
    "high-elves": [
      "/assets/elves/models/characters/ELF_Characters_customizable.FBX",
      `${CDN}/models/races/high_elf.glb`,
      `${CDN}/models/grudge6/ELF_Characters_customizable.glb`,
    ],
    orcs: [
      "/assets/orcs/models/characters/ORC_Characters_Customizable.FBX",
      `${CDN}/models/races/orc.glb`,
      `${CDN}/models/grudge6/ORC_Characters_Customizable.glb`,
    ],
    undead: [
      "/assets/undead/models/characters/UD_Characters_customizable.FBX",
      `${CDN}/models/races/undead.glb`,
      `${CDN}/models/grudge6/UD_Characters_customizable.glb`,
    ],
  };
  const listed = map[raceId] ?? [];
  const local = assetUrl(modelUrl);
  const paths = [
    local,
    ...listed.map((p) => (p.startsWith("http") ? p : assetUrl(p))),
    assetUrl(modelUrl.replace(/\.FBX$/i, ".glb")),
  ];
  return [...new Set(paths)];
}

/**
 * Baked per-hero GLBs are optional (not all 24 are on CDN yet).
 * When VITE_FOUNDRY_BAKED_PREFABS=1, try the single SSOT path only (no 4× 404 cascade).
 * Default: skip baked prefabs → race modular kit (WK_/BRB_/… FBX/GLB) which is production SSOT.
 */
function prefabGlbCandidates(prefabId: string): string[] {
  const enable =
    typeof import.meta !== "undefined" &&
    (import.meta as { env?: Record<string, string> }).env?.VITE_FOUNDRY_BAKED_PREFABS === "1";
  if (!enable) return [];
  // Single path only — avoids hammering assets/character with missing hrothgar-fangborn etc.
  const rel = prefabBakedGlbUrl(prefabId); // /models-glb/prefabs/{id}.glb
  return [`${ASSET_CDN}${rel}`, assetUrl(rel)];
}

/** @deprecated use fitGrudge6Hero — kept for call sites */
function fitToHeight(root: THREE.Object3D, targetM: number): number {
  // Always SI 1.8 m for grudge6 (ignore targetM if wrong)
  const t = Math.abs(targetM - HUMAN_HEIGHT_M) < 0.3 ? targetM : HUMAN_HEIGHT_M;
  const report = fitGrudge6Hero(root, root.name || "crew");
  void t;
  return report.afterH;
}

function applyTexture(root: THREE.Object3D, texUrl: string): void {
  const tex = texLoader.load(assetUrl(texUrl));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const sm = mat as THREE.MeshStandardMaterial;
      if (sm && sm.map !== undefined) {
        sm.map = tex;
        if (typeof sm.metalness === "number" && sm.metalness > 0.5) sm.metalness = 0.12;
        sm.needsUpdate = true;
      }
    }
  });
}

function prepareShadows(root: THREE.Object3D): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

/** Strip hip/root position tracks so pathfinding owns XZ. */
function stripRootMotion(clips: THREE.AnimationClip[]): void {
  for (const clip of clips) {
    clip.tracks = clip.tracks.filter((tr) => {
      const n = tr.name.toLowerCase();
      if (n.includes("position") && /hips|pelvis|root|armature|bip001/.test(n)) return false;
      return true;
    });
  }
}

async function loadUrl(url: string): Promise<{ root: THREE.Group; clips: THREE.AnimationClip[] }> {
  if (/\.glb|\.gltf/i.test(url)) {
    const gltfLoader = await createGltfLoader();
    const gltf = await gltfLoader.loadAsync(url);
    return { root: gltf.scene as THREE.Group, clips: gltf.animations ?? [] };
  }
  const fbx = await fbxLoader.loadAsync(url);
  // FBX Toon RTS often in cm — SI fit handles decade; still apply art forward later if needed
  return { root: fbx as THREE.Group, clips: fbx.animations ?? [] };
}

function resolveVisibleMeshes(hero: FoundryCrewHero, viewerRaceId: string): string[] | null {
  const raceKitId = viewerRaceId as RaceId;
  // Explicit unarmed / harvest / race-only
  if (hero.unarmed || (!hero.classId && !hero.prefabId)) {
    try {
      return getPreset(raceKitId, "unarmed").visibleMeshes;
    } catch {
      return null;
    }
  }

  const prefabList = PREFABS as PrefabCharacter[];
  const prefab =
    (hero.prefabId ? prefabList.find((p: PrefabCharacter) => p.id === hero.prefabId) : null) ||
    prefabForRaceClass(hero.raceId, hero.classId);
  if (prefab) {
    try {
      return prefabVisual(prefab).visibleMeshes;
    } catch {
      /* fall through */
    }
  }

  // Class without known prefab — map class → gear preset id
  const cls = normalizePrefabClassId(hero.classId);
  const presetId =
    cls === "mage"
      ? "mage"
      : cls === "ranger"
        ? "ranger"
        : cls === "warrior"
          ? "warrior"
          : cls === "worge"
            ? "knight"
            : "unarmed";
  try {
    return getPreset(raceKitId, presetId as "mage" | "knight" | "ranger" | "warrior" | "unarmed")
      .visibleMeshes;
  } catch {
    return null;
  }
}

/**
 * Load crew mesh for airship. Prefer baked prefab GLB; race kit + mesh filter; capsule only on hard fail.
 */
export async function loadFoundryCrewHero(hero: FoundryCrewHero): Promise<LoadedCrew> {
  const raceId = mapRaceToViewerId(hero.raceId);
  const race =
    RACES.find((r) => r.id === raceId) ??
    RACES.find((r) => r.id === "western-kingdoms") ??
    RACES[0]!;
  const targetH = HUMAN_HEIGHT_M;

  const prefabList = PREFABS as PrefabCharacter[];
  const prefab =
    (hero.prefabId ? prefabList.find((p: PrefabCharacter) => p.id === hero.prefabId) : null) ||
    (!hero.unarmed ? prefabForRaceClass(hero.raceId, hero.classId) : null);

  const candidates: string[] = [];
  if (hero.modelPath) {
    candidates.push(hero.modelPath, assetUrl(hero.modelPath));
  }
  // Baked class prefab GLB when class kit is selected
  if (prefab && !hero.unarmed) {
    candidates.push(...prefabGlbCandidates(prefab.id));
  }
  candidates.push(...raceLoadCandidates(raceId, race.modelUrl));

  const unique = [...new Set(candidates.filter(Boolean))];
  let lastErr: unknown = null;

  for (const url of unique) {
    try {
      const { root, clips } = await loadUrl(url);
      prepareShadows(root);

      // Modular race kits: Unity-parity EquipmentManager (visibility, not model swap)
      const isBakedPrefab =
        !!prefab &&
        (url.includes(`/prefabs/${prefab.id}`) || url.includes(`prefabs/${prefab.id}.glb`));
      if (!isBakedPrefab) {
        const meshes = resolveVisibleMeshes(hero, raceId);
        if (meshes?.length) {
          const em = new EquipmentManager(prefixForRace(raceId));
          em.catalog(root);
          const result = em.applyVisibleMeshNames(meshes);
          if (result.matched.length === 0) {
            // Fallback: exact name set (legacy gear preset path)
            const want = new Set(meshes);
            root.traverse((node) => {
              if ((node as THREE.Mesh).isMesh || (node as THREE.SkinnedMesh).isSkinnedMesh) {
                if (node.name) node.visible = want.has(node.name);
              }
            });
          }
        }
      }

      if (race.textureUrl && !isBakedPrefab) applyTexture(root, race.textureUrl);
      // SI fit AFTER equip (bbox changes) — unit decade unclamped + feet ground
      stripRootMotion(clips);
      const heightM = fitToHeight(root, targetH);

      // grudge6 FBX art faces +X — world expects +Z when yaw=0
      if (/\.fbx$/i.test(url) || url.includes("Characters_customizable")) {
        if (root.userData.artForwardSet !== true) {
          root.rotation.y += Math.PI / 2;
          root.userData.artForwardSet = true;
        }
      }

      const mixer = clips.length ? new THREE.AnimationMixer(root) : null;
      let idleAction: THREE.AnimationAction | null = null;
      let walkAction: THREE.AnimationAction | null = null;
      if (mixer) {
        const idleClip =
          clips.find((c) => /idle/i.test(c.name)) ||
          clips.find((c) => /stand|breath|tpose|rest/i.test(c.name)) ||
          clips[0];
        const walkClip =
          clips.find((c) => /walk/i.test(c.name)) ||
          clips.find((c) => /run|locomotion|jog/i.test(c.name)) ||
          null;
        if (idleClip) {
          idleAction = mixer.clipAction(idleClip);
          idleAction.setLoop(THREE.LoopRepeat, Infinity);
          idleAction.play();
        }
        if (walkClip && walkClip !== idleClip) {
          walkAction = mixer.clipAction(walkClip);
          walkAction.setLoop(THREE.LoopRepeat, Infinity);
          walkAction.setEffectiveWeight(0);
          walkAction.play();
        }
        // Sample idle then re-ground (hip lift from anim)
        mixer.update(1 / 30);
        reGroundAfterAnimSample(root, 0);
      }

      const g = new THREE.Group();
      g.name = `crew_${hero.id}`;
      g.add(root);
      g.userData.heroId = hero.id;
      g.userData.raceId = raceId;
      g.userData.prefabId = prefab?.id ?? null;
      g.userData.pipeline = isBakedPrefab ? "prefab-baked" : "grudge6";
      g.userData.sourceUrl = url;
      g.userData.heightM = heightM;
      g.userData.siTargetM = HUMAN_HEIGHT_M;

      return { root: g, mixer, idleAction, walkAction, heightM };
    } catch (e) {
      lastErr = e;
    }
  }

  console.error("[foundryCrew] all load paths failed", hero.name, lastErr);
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.28, 1.1, 4, 8),
    new THREE.MeshStandardMaterial({ color: race.color || 0x888888 }),
  );
  body.position.y = 0.85;
  body.castShadow = true;
  g.add(body);
  g.userData.pipeline = "fallback";
  return { root: g, mixer: null, idleAction: null, walkAction: null, heightM: 1.8 };
}

export function setCrewAnim(crew: LoadedCrew, mode: "idle" | "walk"): void {
  if (!crew.mixer) return;
  // Prefer continuous gait when pirate-lord package attached
  const gait = (crew as LoadedCrew & { setGait?: (m: boolean, s?: number) => void })
    .setGait;
  if (gait) {
    gait(mode === "walk", mode === "walk" ? 0.55 : 0);
    return;
  }
  const FADE = 0.2;
  if (mode === "walk" && crew.walkAction) {
    crew.walkAction.enabled = true;
    crew.walkAction.setEffectiveTimeScale(1);
    crew.walkAction.play();
    if (crew.idleAction) {
      crew.idleAction.crossFadeTo(crew.walkAction, FADE, false);
    } else {
      crew.walkAction.setEffectiveWeight(1);
    }
  } else if (crew.idleAction) {
    crew.idleAction.enabled = true;
    crew.idleAction.setEffectiveTimeScale(1);
    crew.idleAction.play();
    if (crew.walkAction) {
      crew.walkAction.crossFadeTo(crew.idleAction, FADE, false);
    } else {
      crew.idleAction.setEffectiveWeight(1);
    }
  }
}
