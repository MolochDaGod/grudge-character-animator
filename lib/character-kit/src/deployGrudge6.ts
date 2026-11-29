/**
 * deployGrudge6 — SINGLE fail-proof path for grudge6 / Toon RTS heroes.
 *
 * SSOT skills: grudge6-full-stack · grudge-character-correctness · grudge-world-scale
 *              · grudge6-modular-characters
 *
 * Mandatory order (never skip, never reimplement elsewhere):
 *   1. Load race KIT — production GLB first, FBX author fallback only
 *   2. unifySkeletons
 *   3. SI height fit 1.8 m (skinned body only, unclamped unit decade)
 *   4. Race atlas (sRGB, flipY=false)
 *   5. EquipmentManager: catalog → hide → mesh_ids / preset visibility
 *   6. re-ground feet after equip
 *   7. art-forward +π/2 (FBX / unproven GLB) once
 *   8. Anim pack by class/preset (baked Bip001, rotation-only) + idle/walk
 *   9. Sample idle → re-ground
 *  10. Capsule metadata + diagnose — height band [1.55, 2.05]
 *
 * NEVER: Meshy capsule as hero · pelvis-as-feet · fit weapons to 1.8 ·
 *        second cinema-only scale/equip fork · Mixamo bones on Bip001
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  createTextureLoader,
  resolveAssetUrl,
} from "./assetBase";
import { unifySkeletons } from "./skeleton";
import { RACE_ASSETS, type RaceId } from "./raceAssets";
import { getPreset, type PresetId } from "./gearPresets";
import {
  EquipmentManager,
  prefixForRace,
  type MeshIdApplyResult,
} from "./equipmentManager";
import {
  ANIM_PACK_CLIPS,
  asAnimPack,
  loadBakedClip,
  playPackClips,
  type AnimPack,
} from "./anims";

// ── SI constants (grudge-world-scale) ─────────────────────────────────
export const HUMAN_HEIGHT_M = 1.8;
export const HERO_HEIGHT_BAND: readonly [number, number] = [1.55, 2.05];
/** PLAYER_CAPSULE — r=0.35, halfH=0.55 ≈ 1.8 m total */
export const PLAYER_CAPSULE = {
  radius: 0.35,
  halfHeight: 0.55,
} as const;

const _v = new THREE.Vector3();

// ── Types ─────────────────────────────────────────────────────────────

export interface DeployGrudge6Opts {
  raceId: RaceId | string;
  /** Explicit mesh_ids (preferred when available from save / prefab). */
  meshIds?: string[];
  /** Gear preset when meshIds not set. */
  presetId?: PresetId;
  unarmed?: boolean;
  /** Override anim pack; default from gear preset / class. */
  animPack?: AnimPack | string;
  /** Class slug → preset mapping when presetId omitted. */
  classId?: string | null;
  /** Optional absolute/relative model override (saved model3d). Tried first. */
  modelUrl?: string | null;
  /** Prefer production GLB on CDN before local FBX. Default true. */
  preferProductionGlb?: boolean;
  /** Load baked anim pack idle/walk. Default true. */
  loadAnimPack?: boolean;
  groundY?: number;
  label?: string;
  cdn?: string;
  targetHeightM?: number;
  /**
   * Optional GLTF loader factory (Foundry injects meshopt-aware loader).
   * Must return a loader with `.loadAsync(url)`.
   */
  createGltfLoader?: () => Promise<{ loadAsync: (url: string) => Promise<{ scene: THREE.Object3D; animations?: THREE.AnimationClip[] }> }>;
}

export interface Grudge6Diagnosis {
  ok: boolean;
  heightM: number;
  humanX: number;
  unitDiagnosis: string;
  feetMinY: number;
  pelvisFound: boolean;
  handFound: boolean;
  artForwardSet: boolean;
  equipMatched: number;
  errors: string[];
  warnings: string[];
}

export interface DeployedGrudge6 {
  /** Outer group: place this in the world (feet at local y=0). */
  root: THREE.Group;
  /** Kit model under root (scale / facing live here). */
  model: THREE.Object3D;
  equipment: EquipmentManager;
  mixer: THREE.AnimationMixer | null;
  idleAction: THREE.AnimationAction | null;
  walkAction: THREE.AnimationAction | null;
  animPack: AnimPack;
  heightM: number;
  capsule: typeof PLAYER_CAPSULE;
  diagnosis: Grudge6Diagnosis;
  sourceUrl: string;
  raceId: RaceId;
  pipeline: "grudge6";
}

// ── Race id ───────────────────────────────────────────────────────────

export function fleetRaceToKitId(raceId: string): RaceId {
  const r = (raceId || "human").toLowerCase().replace(/[^a-z]/g, "");
  if (r.includes("barb") || r === "brb") return "barbarians";
  if (r.includes("dwarf") || r === "dwf") return "dwarves";
  if (r.includes("elf") || r.includes("highelf")) return "high-elves";
  if (r.includes("orc")) return "orcs";
  if (r.includes("undead") || r === "ud") return "undead";
  // Product race `human` === author Western Kingdoms (WK_) === toon human.glb
  if (
    r === "human" ||
    r === "wk" ||
    r.includes("westernkingdom") ||
    r.includes("westking")
  ) {
    return "western-kingdoms";
  }
  return "western-kingdoms";
}

export function classToPresetId(classId?: string | null, unarmed?: boolean): PresetId {
  if (unarmed || !classId) return "unarmed";
  const c = classId.toLowerCase();
  if (c === "mage" || c === "wizard" || c === "shaman" || c === "lich" || c === "priest") return "mage";
  if (c === "ranger" || c === "archer" || c === "hunter" || c === "shade" || c === "thief") return "ranger";
  if (c === "warrior" || c === "fighter" || c === "raider") return "warrior";
  if (c === "worge" || c === "knight" || c === "warchief" || c === "deathknight" || c === "verduror") return "worge";
  return "warrior";
}

export function presetToAnimPack(presetId: PresetId): AnimPack {
  switch (presetId) {
    case "mage":
      return "magic";
    case "worge":
      return "magic";
    case "ranger":
      return "longbow";
    case "unarmed":
      return "unarmed";
    case "warrior":
    default:
      return "sword_shield";
  }
}

// ── Model candidates (Toon RTS PLAY only by default) ──────────────────

/** Golden Warlords play kits — ObjectStore grudge6-kit / GRUDGE6_PLAY_PATH_PURGE */
export const WARLORDS_PLAY_CONTRACT_VERSION = "2026-08-07.harden.1";
export const WARLORDS_PLAY_KIT_PATH =
  "asset-packs/toon-rts-characters/glb/characters/";

const TOON_SLUG: Record<RaceId, string> = {
  barbarians: "barbarian",
  dwarves: "dwarf",
  "high-elves": "elf",
  orcs: "orc",
  undead: "undead",
  "western-kingdoms": "human",
};

/** URL fragments banned for PLAY (purge list). */
export const PLAY_BANNED_URL_FRAGMENTS = Object.freeze([
  "models/races/",
  "models/grudge6/metaverse/",
  "models/grudge6/races/",
  "models/characters/grudge6/",
  "30characters",
  "meshy",
  "Characters_customizable",
]);

export function toonRtsPlayUrl(raceId: RaceId, cdn = "https://assets.grudge-studio.com"): string {
  const base = cdn.replace(/\/$/, "");
  return `${base}/${WARLORDS_PLAY_KIT_PATH}${TOON_SLUG[raceId]}.glb`;
}

export function isToonRtsPlayUrl(url: string): boolean {
  return (
    typeof url === "string" &&
    url.includes(WARLORDS_PLAY_KIT_PATH) &&
    /\.glb(\?|$)/i.test(url) &&
    !PLAY_BANNED_URL_FRAGMENTS.some((b) => url.includes(b))
  );
}

/**
 * Model candidates.
 * PLAY default: **exactly one** Toon RTS GLB — fail closed, no races/metaverse/FBX ladder.
 * Lab: pass `allowLabFallback: true` to include races bake / author FBX.
 */
export function grudge6ModelCandidates(
  raceId: RaceId,
  opts?: {
    modelUrl?: string | null;
    preferProductionGlb?: boolean;
    cdn?: string;
    /** Lab only — never for Warlords play / Prefab / Foundry crew */
    allowLabFallback?: boolean;
  },
): string[] {
  const cdn = (opts?.cdn ?? "https://assets.grudge-studio.com").replace(/\/$/, "");
  const asset = RACE_ASSETS[raceId];
  const prefix = prefixForRace(raceId).replace(/_$/, "");
  const toon = toonRtsPlayUrl(raceId, cdn);

  const out: string[] = [];
  // Saved path only if already golden Toon
  if (opts?.modelUrl && isToonRtsPlayUrl(opts.modelUrl)) {
    out.push(opts.modelUrl);
  } else if (opts?.modelUrl && opts.allowLabFallback) {
    out.push(opts.modelUrl);
  }

  // Always prefer Toon first
  out.push(toon);

  if (opts?.allowLabFallback) {
    const lab = [
      `${cdn}/models/grudge6/races/${prefix}_Characters.glb`,
      asset.modelUrl,
      asset.modelUrl.replace(/\.FBX$/i, ".glb"),
      `${cdn}/models/grudge6/races/${prefix}_Characters.fbx`,
    ];
    out.push(...lab);
  }

  // Strip banned fragments unless lab explicitly allowed
  return [
    ...new Set(
      out.filter((u) => {
        if (!u) return false;
        if (opts?.allowLabFallback) return true;
        if (isToonRtsPlayUrl(u)) return true;
        return !PLAY_BANNED_URL_FRAGMENTS.some((b) => u.includes(b));
      }),
    ),
  ];
}

// ── Measure / fit / ground (bodyBox + unit decade) ────────────────────

/** Skinned body AABB only — never gear-only or raw meshopt bind-pose. */
export function bodyBox(root: THREE.Object3D): THREE.Box3 {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh) sm.skeleton?.update();
  });
  const box = new THREE.Box3();
  let n = 0;
  root.traverse((node) => {
    if (!(node instanceof THREE.SkinnedMesh) || !node.visible) return;
    try {
      box.expandByObject(node);
      n++;
    } catch {
      /* skip broken skins */
    }
  });
  if (n === 0) box.setFromObject(root);
  return box;
}

export function measureHeightM(root: THREE.Object3D): number {
  const box = bodyBox(root);
  if (box.isEmpty()) return 1e-4;
  return Math.max(box.getSize(new THREE.Vector3()).y, 1e-4);
}

function findPelvis(root: THREE.Object3D): THREE.Bone | null {
  let best: THREE.Bone | null = null;
  let score = -1;
  root.traverse((o) => {
    const b = o as THREE.Bone;
    if (!b.isBone || !b.name) return;
    const n = b.name.toLowerCase().replace(/[^a-z0-9]/g, "");
    let s = 0;
    if (n === "bip001pelvis" || n === "pelvis") s = 100;
    else if (n.endsWith("pelvis")) s = 90;
    else if (n === "mixamorighips" || n === "hips") s = 80;
    if (s > score) {
      score = s;
      best = b;
    }
  });
  return best;
}

function findHand(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((o) => {
    if (found || !o.name) return;
    if (/R_hand_container|Bip001 R Hand|mixamorigRightHand/i.test(o.name)) found = true;
  });
  return found;
}

/**
 * SI fit: unit decade UNCLAMPED (100× cm-as-m → ×0.01).
 * Never invent ×100 upscale from meshopt bone under-measure alone.
 */
export function fitToHumanHeight(
  root: THREE.Object3D,
  targetM = HUMAN_HEIGHT_M,
  label = "hero",
): { heightM: number; unitFix: number; unitDiagnosis: string } {
  root.scale.set(1, 1, 1);
  root.position.y = 0;
  root.updateMatrixWorld(true);

  const primaryH = measureHeightM(root);
  const worldBox = new THREE.Box3().setFromObject(root);
  const worldH = worldBox.isEmpty()
    ? primaryH
    : Math.max(worldBox.getSize(new THREE.Vector3()).y, 1e-4);

  // Prefer larger trustworthy height for decade when bones under-estimate
  let beforeH = primaryH;
  if (primaryH < targetM * 0.35 && worldH > targetM * 0.5) beforeH = worldH;
  else if (worldH > primaryH * 5 && worldH < targetM * 50) beforeH = worldH;

  const ratio = beforeH / targetM;
  let unitFix = 1;
  let unitDiagnosis = "ok";

  // Downscale decades only when clearly huge (cm-as-m)
  if (ratio > 40 && ratio < 400) {
    unitFix = 0.01;
    unitDiagnosis = "x100";
  } else if (ratio > 400 && ratio < 4000) {
    unitFix = 0.001;
    unitDiagnosis = "x1000";
  } else if (ratio > 6 && ratio < 40) {
    unitFix = 0.1;
    unitDiagnosis = "x10";
  } else if (worldH / targetM < 0.25 && ratio < 0.25) {
    // Both bone+world tiny → true m-as-cm
    if (ratio > 0.0004 && ratio < 0.004) {
      unitFix = 1000;
      unitDiagnosis = "x0.001";
    } else if (ratio > 0.004 && ratio < 0.04) {
      unitFix = 100;
      unitDiagnosis = "x0.01";
    } else if (ratio > 0.04 && ratio < 0.25) {
      unitFix = 10;
      unitDiagnosis = "x0.1";
    }
  }

  if (unitFix !== 1) {
    root.scale.multiplyScalar(unitFix);
    root.updateMatrixWorld(true);
  }

  let midH = measureHeightM(root);
  let fitS = targetM / Math.max(midH, 1e-4);
  // Guard meshopt false ×100 upscale
  if (fitS > 15) {
    const wh = worldBox.isEmpty()
      ? midH
      : Math.max(new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y, 1e-4);
    fitS = targetM / Math.max(wh, 1e-4);
    if (fitS > 15) fitS = 1;
    console.warn(
      `[deployGrudge6] ${label} fitS clamped (midH=${midH.toFixed(4)}) — meshopt/bind-pose trap`,
    );
  }
  root.scale.multiplyScalar(fitS);
  root.updateMatrixWorld(true);

  // Hard final band
  let afterH = measureHeightM(root);
  if (afterH > targetM * 1.5 || afterH < targetM * 0.5) {
    const correct = targetM / Math.max(afterH, 1e-4);
    root.scale.multiplyScalar(correct);
    root.updateMatrixWorld(true);
    afterH = measureHeightM(root);
    console.warn(
      `[deployGrudge6] ${label} HARD CORRECT ×${correct.toFixed(4)} → ${afterH.toFixed(3)}m`,
    );
  }

  root.userData.grudgeHeightFit = true;
  root.userData.grudgeUnitFix = unitFix;
  root.userData.grudgeNativeHeight = beforeH;

  console.info(
    `[deployGrudge6] ${label} before=${beforeH.toFixed(3)} unit=${unitDiagnosis}(×${unitFix}) → ${afterH.toFixed(3)}m (${(afterH / HUMAN_HEIGHT_M).toFixed(2)}× human)`,
  );

  return { heightM: afterH, unitFix, unitDiagnosis };
}

export function groundFeetLocal(root: THREE.Object3D, groundY = 0): number {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh) sm.skeleton?.update();
  });
  const box = bodyBox(root);
  if (box.isEmpty()) return 0;
  const dy = groundY - box.min.y;
  root.position.y += dy;
  root.updateMatrixWorld(true);
  return dy;
}

export function centerXZOnPelvis(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const pelvis = findPelvis(root);
  const ax = new THREE.Vector3();
  if (pelvis) pelvis.getWorldPosition(ax);
  else bodyBox(root).getCenter(ax);
  const origin = new THREE.Vector3();
  root.getWorldPosition(origin);
  root.position.x -= ax.x - origin.x;
  root.position.z -= ax.z - origin.z;
  root.updateMatrixWorld(true);
}

export function applyArtForwardPlusZ(root: THREE.Object3D, yaw = Math.PI / 2): boolean {
  if (root.userData.artForwardSet === true) return false;
  root.rotation.y = yaw;
  root.userData.artForwardSet = true;
  root.userData.artForwardYaw = yaw;
  root.updateMatrixWorld(true);
  return true;
}

export function reGroundAfterAnimSample(root: THREE.Object3D, groundY = 0): number {
  groundFeetLocal(root, groundY);
  return measureHeightM(root);
}

// ── Atlas ─────────────────────────────────────────────────────────────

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
    vertexColors: false,
  });
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)) return;
    if (!node.name) return;
    node.material = mat;
  });
  return tex;
}

// ── Diagnose ──────────────────────────────────────────────────────────

export function diagnoseGrudge6(
  root: THREE.Object3D,
  extra?: { equipMatched?: number },
): Grudge6Diagnosis {
  const heightM = measureHeightM(root);
  const box = bodyBox(root);
  const feetMinY = box.isEmpty() ? 0 : box.min.y;
  const errors: string[] = [];
  const warnings: string[] = [];
  if (heightM < HERO_HEIGHT_BAND[0] || heightM > HERO_HEIGHT_BAND[1]) {
    errors.push(`height ${heightM.toFixed(3)}m outside [${HERO_HEIGHT_BAND[0]}, ${HERO_HEIGHT_BAND[1]}]`);
  }
  if (Math.abs(feetMinY) > 0.12) {
    warnings.push(`feet minY=${feetMinY.toFixed(3)} (want ~0)`);
  }
  const pelvisFound = !!findPelvis(root);
  if (!pelvisFound) warnings.push("pelvis bone not found");
  const handFound = findHand(root);
  if (!handFound) warnings.push("hand bone / R_hand_container not found");
  const artForwardSet = root.userData.artForwardSet === true;
  return {
    ok: errors.length === 0,
    heightM,
    humanX: heightM / HUMAN_HEIGHT_M,
    unitDiagnosis: String(root.userData.grudgeUnitFix ?? 1),
    feetMinY,
    pelvisFound,
    handFound,
    artForwardSet,
    equipMatched: extra?.equipMatched ?? 0,
    errors,
    warnings,
  };
}

// ── Load helpers ──────────────────────────────────────────────────────

async function loadModelUrl(
  url: string,
  createGltf?: DeployGrudge6Opts["createGltfLoader"],
): Promise<{ root: THREE.Group; clips: THREE.AnimationClip[]; isFbx: boolean }> {
  const isGltf = /\.glb|\.gltf/i.test(url);
  if (isGltf) {
    const loader = createGltf
      ? await createGltf()
      : new GLTFLoader();
    const gltf = await loader.loadAsync(url);
    return {
      root: gltf.scene as THREE.Group,
      clips: gltf.animations ?? [],
      isFbx: false,
    };
  }
  const fbx = await new FBXLoader().loadAsync(url);
  return { root: fbx as THREE.Group, clips: fbx.animations ?? [], isFbx: true };
}

/**
 * Kill hip-float / mesh shake on grounded kits.
 * - ALL bone .position tracks (bind proportions differ → stretch + jitter)
 * - ALL .scale tracks (100× / explode)
 * Baked packs already go through toRotationOnlyClip; this covers embedded/FBX fallbacks.
 */
function stripRootMotion(clips: THREE.AnimationClip[]): void {
  for (const clip of clips) {
    clip.tracks = clip.tracks.filter((tr) => {
      const n = tr.name;
      if (/\.position$/i.test(n) || n.toLowerCase().includes(".position")) return false;
      if (/\.scale$/i.test(n) || n.toLowerCase().includes(".scale")) return false;
      return true;
    });
  }
}

function prepareShadows(root: THREE.Object3D): void {
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
}

// ── Main deploy ───────────────────────────────────────────────────────

/**
 * THE single entry for grudge6 heroes. All Foundry / Open / grass surfaces
 * should call this — never invent a parallel loader.
 */
export async function deployGrudge6(opts: DeployGrudge6Opts): Promise<DeployedGrudge6> {
  const raceId = fleetRaceToKitId(String(opts.raceId));
  const label = opts.label ?? `grudge6:${raceId}`;
  const targetM = opts.targetHeightM ?? HUMAN_HEIGHT_M;
  const groundY = opts.groundY ?? 0;
  const asset = RACE_ASSETS[raceId];
  const prefix = prefixForRace(raceId);

  const presetId: PresetId =
    opts.presetId ??
    classToPresetId(opts.classId, opts.unarmed);
  const animPack: AnimPack = opts.animPack
    ? asAnimPack(String(opts.animPack))
    : presetToAnimPack(presetId);

  const meshIds =
    opts.meshIds?.length
      ? opts.meshIds
      : getPreset(raceId, opts.unarmed ? "unarmed" : presetId).visibleMeshes;

  const candidates = grudge6ModelCandidates(raceId, {
    modelUrl: opts.modelUrl,
    preferProductionGlb: opts.preferProductionGlb,
    cdn: opts.cdn,
  });

  let lastErr: unknown = null;

  for (const raw of candidates) {
    const url = raw.startsWith("http") || raw.startsWith("/") ? raw : resolveAssetUrl(raw);
    try {
      const { root: model, clips, isFbx } = await loadModelUrl(url, opts.createGltfLoader);
      const isToonPlay = isToonRtsPlayUrl(url);
      model.name = model.name || `${prefix}kit`;
      model.userData.importUrl = url;
      model.userData.importPipeline = isToonPlay
        ? "toon-rts-glb"
        : isFbx
          ? "fbx-atlas"
          : "glb-baked";
      if (isToonPlay) {
        model.userData.grudge6Play = true;
        model.userData.warlordsPlayContract = WARLORDS_PLAY_CONTRACT_VERSION;
        // Toon faces +Z already — do not π/2 yaw
        model.userData.artForwardProven = true;
      }
      prepareShadows(model);

      // 2) unify skeletons (multi-skin kits) — skip on play Toon (can corrupt)
      if (!isToonPlay) {
        unifySkeletons(model);
      }

      // 4) Atlas: NEVER forceAtlas on good Toon embeds (green sludge)
      if (!isToonPlay) {
        try {
          applyRaceAtlas(model, asset.textureUrl);
        } catch (e) {
          console.warn(`[deployGrudge6] ${label} atlas bind failed`, e);
        }
      } else {
        // Normalize embed maps sRGB only
        model.traverse((node) => {
          if (!(node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)) return;
          const mats = Array.isArray(node.material) ? node.material : [node.material];
          for (const m of mats) {
            const sm = m as THREE.MeshStandardMaterial;
            if (sm?.map) {
              sm.map.colorSpace = THREE.SRGBColorSpace;
              sm.map.flipY = false;
              sm.map.needsUpdate = true;
            }
          }
        });
      }

      // 5) EquipmentManager — visibility only, never model swap
      const equipment = new EquipmentManager(prefix);
      equipment.catalog(model);
      let equipResult: MeshIdApplyResult = { matched: [], missing: [] };
      if (meshIds.length) {
        equipResult = equipment.applyVisibleMeshNames(meshIds);
        if (equipResult.matched.length === 0) {
          // Fuzzy mesh_ids
          equipResult = equipment.applyMeshIds(meshIds);
        }
        if (equipResult.matched.length === 0) {
          equipment.ensureBaseArmorVisible();
          console.warn(
            `[deployGrudge6] ${label} equip mesh match=0 — base armor only`,
          );
        }
      } else {
        equipment.ensureBaseArmorVisible();
      }

      // 6) Fit + ground + face (order after equip)
      const fit = fitToHumanHeight(model, targetM, label);
      // 7) Art-forward for FBX author only — never Toon play
      if (isFbx && !isToonPlay) {
        applyArtForwardPlusZ(model, Math.PI / 2);
      }
      centerXZOnPelvis(model);
      groundFeetLocal(model, groundY);

      // 8) Anim pack — baked Bip001 preferred; embedded clips as fallback
      stripRootMotion(clips);
      const mixer = new THREE.AnimationMixer(model);
      let idleAction: THREE.AnimationAction | null = null;
      let walkAction: THREE.AnimationAction | null = null;

      if (opts.loadAnimPack !== false) {
        const pack = isToonPlay ? playPackClips(animPack) : ANIM_PACK_CLIPS[animPack];
        try {
          const idleClip = await loadBakedClip(pack.idle);
          idleAction = mixer.clipAction(idleClip);
          idleAction.setLoop(THREE.LoopRepeat, Infinity);
          idleAction.play();
        } catch {
          /* fall through to embedded */
        }
        try {
          const walkClip = await loadBakedClip(pack.walk);
          walkAction = mixer.clipAction(walkClip);
          walkAction.setLoop(THREE.LoopRepeat, Infinity);
          walkAction.setEffectiveWeight(0);
          walkAction.play();
        } catch {
          /* optional */
        }
      }

      if (!idleAction && clips.length) {
        const idleClip =
          clips.find((c) => /idle/i.test(c.name)) ||
          clips.find((c) => /stand|breath|rest/i.test(c.name)) ||
          clips[0];
        if (idleClip) {
          idleAction = mixer.clipAction(idleClip);
          idleAction.setLoop(THREE.LoopRepeat, Infinity);
          idleAction.play();
        }
        const walkClip =
          clips.find((c) => /walk/i.test(c.name)) ||
          clips.find((c) => /run|locomotion|jog/i.test(c.name)) ||
          null;
        if (walkClip && walkClip !== idleClip) {
          walkAction = mixer.clipAction(walkClip);
          walkAction.setLoop(THREE.LoopRepeat, Infinity);
          walkAction.setEffectiveWeight(0);
          walkAction.play();
        }
      }

      // 9) Sample + re-ground (hip lift from anim)
      if (idleAction) {
        mixer.update(1 / 30);
        reGroundAfterAnimSample(model, groundY);
      }

      // 10) Diagnose — hard re-fit once if out of band
      let diagnosis = diagnoseGrudge6(model, {
        equipMatched: equipResult.matched.length,
      });
      if (!diagnosis.ok) {
        fitToHumanHeight(model, targetM, `${label}-refit`);
        groundFeetLocal(model, groundY);
        diagnosis = diagnoseGrudge6(model, {
          equipMatched: equipResult.matched.length,
        });
      }
      if (!diagnosis.ok) {
        console.error(
          `[deployGrudge6] ${label} OUT OF BAND after refit:`,
          diagnosis.errors,
        );
      }

      const heightM = diagnosis.heightM;
      const outer = new THREE.Group();
      outer.name = `deploy_${raceId}`;
      outer.add(model);
      outer.userData.pipeline = isToonPlay ? "toon-rts-glb" : "grudge6";
      outer.userData.importPipeline = model.userData.importPipeline;
      outer.userData.raceId = raceId;
      outer.userData.animPack = animPack;
      outer.userData.heightM = heightM;
      outer.userData.siTargetM = targetM;
      outer.userData.capsule = { ...PLAYER_CAPSULE };
      outer.userData.sourceUrl = url;
      outer.userData.grudge6Deploy = true;
      if (isToonPlay) {
        outer.userData.grudge6Play = true;
        outer.userData.warlordsPlayContract = WARLORDS_PLAY_CONTRACT_VERSION;
      }

      console.info(
        `[deployGrudge6] OK ${label} h=${heightM.toFixed(2)}m pack=${animPack} equip=${equipResult.matched.length} url=${url}`,
      );

      return {
        root: outer,
        model,
        equipment,
        mixer: idleAction || walkAction ? mixer : null,
        idleAction,
        walkAction,
        animPack,
        heightM,
        capsule: PLAYER_CAPSULE,
        diagnosis,
        sourceUrl: url,
        raceId,
        pipeline: "grudge6",
      };
    } catch (e) {
      lastErr = e;
      console.warn(`[deployGrudge6] load fail ${url}`, e);
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error(`[deployGrudge6] failed all candidates for ${raceId}`);
}

/** Idle ↔ walk weight blend (Foundry cinema / deck AI). Avoids double-crossFade weight fights. */
export function setDeployedGait(
  d: Pick<DeployedGrudge6, "mixer" | "idleAction" | "walkAction">,
  mode: "idle" | "walk",
): void {
  if (!d.mixer) return;
  const FADE = 0.22;
  const idle = d.idleAction;
  const walk = d.walkAction;
  if (mode === "walk" && walk) {
    walk.enabled = true;
    walk.setEffectiveTimeScale(1);
    if (!walk.isRunning()) {
      walk.reset();
      walk.play();
    }
    walk.setEffectiveWeight(1);
    walk.fadeIn(FADE);
    if (idle && idle !== walk) {
      idle.fadeOut(FADE);
    }
  } else if (mode === "walk" && !walk && idle) {
    // No walk clip — keep idle playing (still animated, not T-pose)
    idle.enabled = true;
    if (!idle.isRunning()) idle.play();
    idle.setEffectiveWeight(1);
  } else if (idle) {
    idle.enabled = true;
    idle.setEffectiveTimeScale(1);
    if (!idle.isRunning()) {
      idle.reset();
      idle.play();
    }
    idle.setEffectiveWeight(1);
    idle.fadeIn(FADE);
    if (walk && walk !== idle) {
      walk.fadeOut(FADE);
    }
  }
}
