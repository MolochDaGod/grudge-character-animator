/**
 * Motion helpers for pirate lords + optional Mixamo pack (legacy).
 *
 * Production Warlords deck NPCs use native Meshy toon packs via
 * `toonPirateLordLoader.ts` (racalvintoon / cptjohnwaynetoon / scourgefaithtoon).
 *
 * This module still exports:
 *   - fitHeight, stripHipRootPositionTracks, rebindClipToBones, prepareMixamoClip
 *   - optional motion/ pack loaders (dev / retarget lab)
 *
 * Legacy racalvin-king.glb Mixamo SSOT was removed — toon Character_output is SSOT.
 */
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import {
  fitCharacterRootToHeightM,
  PIRATE_LORD_HEIGHT_M,
} from "../../lib/siCharacterFit";

const gltfLoader = new GLTFLoader();
const fbxLoader = new FBXLoader();

/** @deprecated prefer PIRATE_LORD_HEIGHT_M from siCharacterFit */
export const PIRATE_HEIGHT_M = PIRATE_LORD_HEIGHT_M;
/** @deprecated Meshy toon character is SSOT — kept for optional motion pack labs */
export const RACALVIN_SSOT =
  "/assets/world/pirate-lords/toon/racalvin-character.glb";
const MOTION_BASE = "/assets/world/pirate-lords/motion";
const ANIMS_BASE = "/assets/world/pirate-lords/anims";

/** Semantic roles for deck AI + future combat overlays */
export type MotionRole =
  | "idle"
  | "walk"
  | "walk_back"
  | "walk_left"
  | "walk_right"
  | "run"
  | "run_back"
  | "run_left"
  | "run_right"
  | "run_stop"
  | "turn_left"
  | "turn_right";

/**
 * Full Ra Calvin Mixamo motion package (GLB preferred; FBX dev fallback).
 * Filenames match the on-disk motion/ folder.
 */
/**
 * Prefer baked JSON (AnimationClip.toJSON — reliable on Pages),
 * then GLB, then raw FBX for local/dev.
 * Track names in this pack are bare Mixamo (Hips, LeftUpLeg…) — rebind maps to mixamorig*.
 */
export const MOTION_PACK: Record<MotionRole, string[]> = {
  idle: [
    `${MOTION_BASE}/standing-idle-01.json`,
    `${MOTION_BASE}/standing-idle-01.glb`,
    `${ANIMS_BASE}/idle.glb`,
    `${MOTION_BASE}/standing-idle-01.fbx`,
  ],
  walk: [
    `${MOTION_BASE}/standing-walk-forward.json`,
    `${MOTION_BASE}/standing-walk-forward.glb`,
    `${ANIMS_BASE}/walk.glb`,
    `${MOTION_BASE}/standing-walk-forward.fbx`,
  ],
  walk_back: [
    `${MOTION_BASE}/standing-walk-back.json`,
    `${MOTION_BASE}/standing-walk-back.glb`,
    `${MOTION_BASE}/standing-walk-back.fbx`,
  ],
  walk_left: [
    `${MOTION_BASE}/standing-walk-left.json`,
    `${MOTION_BASE}/standing-walk-left.glb`,
    `${MOTION_BASE}/standing-walk-left.fbx`,
  ],
  walk_right: [
    `${MOTION_BASE}/standing-walk-right.json`,
    `${MOTION_BASE}/standing-walk-right.glb`,
    `${MOTION_BASE}/standing-walk-right.fbx`,
  ],
  run: [
    `${MOTION_BASE}/standing-run-forward.json`,
    `${MOTION_BASE}/standing-run-forward.glb`,
    `${ANIMS_BASE}/run.glb`,
    `${MOTION_BASE}/standing-run-forward.fbx`,
  ],
  run_back: [
    `${MOTION_BASE}/standing-run-back.json`,
    `${MOTION_BASE}/standing-run-back.glb`,
    `${MOTION_BASE}/standing-run-back.fbx`,
  ],
  run_left: [
    `${MOTION_BASE}/standing-run-left.json`,
    `${MOTION_BASE}/standing-run-left.glb`,
    `${MOTION_BASE}/standing-run-left.fbx`,
  ],
  run_right: [
    `${MOTION_BASE}/standing-run-right.json`,
    `${MOTION_BASE}/standing-run-right.glb`,
    `${MOTION_BASE}/standing-run-right.fbx`,
  ],
  run_stop: [
    `${MOTION_BASE}/standing-run-forward-stop.json`,
    `${MOTION_BASE}/standing-run-forward-stop.glb`,
    `${MOTION_BASE}/standing-run-forward-stop.fbx`,
  ],
  turn_left: [
    `${MOTION_BASE}/standing-turn-90-left.json`,
    `${MOTION_BASE}/standing-turn-90-left.glb`,
    `${MOTION_BASE}/standing-turn-90-left.fbx`,
  ],
  turn_right: [
    `${MOTION_BASE}/standing-turn-90-right.json`,
    `${MOTION_BASE}/standing-turn-90-right.glb`,
    `${MOTION_BASE}/standing-turn-90-right.fbx`,
  ],
};

// ─── @grudge-studio/character motion helpers (inlined — no hard npm dep) ───

const HIP_ROOT_BONE_RE =
  /(bip001(\s|_)?(pelvis|hip)?|hips|mixamorig:?hips|root|armature)/i;

export function isHipOrRootPositionTrack(trackName: string): boolean {
  if (!/\.position$/i.test(trackName)) return false;
  const bone = trackName.split(".")[0] || "";
  return HIP_ROOT_BONE_RE.test(bone) || /^(root|hips|pelvis)$/i.test(bone);
}

/** Strip only hip/root translation so pathfinding owns XZ; keep rotation. */
export function stripHipRootPositionTracks(
  clip: THREE.AnimationClip,
): THREE.AnimationClip {
  const next = clip.clone();
  next.tracks = clip.tracks.filter((t) => !isHipOrRootPositionTrack(t.name));
  return next;
}

export function normalizeBoneToken(name: string): string {
  return (
    name
      .replace(/^mixamorig:?/i, "")
      .replace(/^bip001[\s_]?/i, "")
      .replace(/[^a-z0-9]/gi, "")
      .toLowerCase()
      // Spine01 → spine1 so pack tracks match mixamorigSpine1
      .replace(/(\D)0+(\d)/g, "$1$2")
  );
}

/** Extra pack-name → Mixamo joint aliases (bare Mixamo FBX exports). */
const BONE_ALIASES: Record<string, string[]> = {
  hips: ["hips", "pelvis"],
  spine: ["spine"],
  spine1: ["spine1", "spine01"],
  spine2: ["spine2", "spine02"],
  neck: ["neck"],
  head: ["head"],
  leftupleg: ["leftupleg", "leftthigh"],
  leftleg: ["leftleg", "leftcalf", "leftlowleg"],
  leftfoot: ["leftfoot"],
  rightupleg: ["rightupleg", "rightthigh"],
  rightleg: ["rightleg", "rightcalf", "rightlowleg"],
  rightfoot: ["rightfoot"],
  leftshoulder: ["leftshoulder", "leftclavicle"],
  leftarm: ["leftarm", "leftupperarm"],
  leftforearm: ["leftforearm", "leftlowerarm"],
  lefthand: ["lefthand"],
  rightshoulder: ["rightshoulder", "rightclavicle"],
  rightarm: ["rightarm", "rightupperarm"],
  rightforearm: ["rightforearm", "rightlowerarm"],
  righthand: ["righthand"],
};

// ─── loaders / bone helpers ────────────────────────────────────────────────

/** SI height fit — unit decade unclamped + feet ground (see siCharacterFit). */
export function fitHeight(root: THREE.Object3D, targetM = PIRATE_HEIGHT_M): void {
  fitCharacterRootToHeightM(root, targetM, {
    label: root.name || "fitHeight",
    ground: true,
  });
}

function collectBones(root: THREE.Object3D): THREE.Bone[] {
  const bones: THREE.Bone[] = [];
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones.push(o as THREE.Bone);
  });
  return bones;
}

function firstSkinned(root: THREE.Object3D): THREE.SkinnedMesh | null {
  let found: THREE.SkinnedMesh | null = null;
  root.traverse((o) => {
    if (!found && (o as THREE.SkinnedMesh).isSkinnedMesh) {
      found = o as THREE.SkinnedMesh;
    }
  });
  return found;
}

function firstMesh(root: THREE.Object3D): THREE.Mesh | null {
  let found: THREE.Mesh | null = null;
  root.traverse((o) => {
    if (!found && (o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) {
      found = o as THREE.Mesh;
    }
  });
  // Prefer any mesh if only skinned present
  if (!found) {
    root.traverse((o) => {
      if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
    });
  }
  return found;
}

function boneNameSet(bones: THREE.Bone[]): Set<string> {
  return new Set(bones.map((b) => b.name));
}

/**
 * Remap clip track bone names onto this skeleton's actual bone names.
 * Handles mixamorig: / mixamorig / bare Mixamo variants.
 */
export function rebindClipToBones(
  clip: THREE.AnimationClip,
  boneNames: Set<string>,
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  const list = [...boneNames];
  const tokenMap = new Map<string, string>();
  for (const n of list) tokenMap.set(normalizeBoneToken(n), n);

  // Reverse alias index: any pack token → actual bone name on skeleton
  const aliasToBone = new Map<string, string>();
  for (const [canonical, aliases] of Object.entries(BONE_ALIASES)) {
    const bone =
      tokenMap.get(canonical) ||
      list.find((n) => normalizeBoneToken(n) === canonical);
    if (!bone) continue;
    for (const a of aliases) aliasToBone.set(a, bone);
  }

  for (const tr of clip.tracks) {
    const dot = tr.name.lastIndexOf(".");
    if (dot < 0) continue;
    let bone = tr.name.slice(0, dot);
    const prop = tr.name.slice(dot + 1);
    // Skip non-deform helpers
    if (/^armature$/i.test(bone) || /^root$/i.test(bone)) continue;

    const bare = bone.replace(/^mixamorig:?/i, "");
    const variants = [
      bone,
      bare,
      `mixamorig${bare}`,
      `mixamorig:${bare}`,
      bone.replace(/^mixamorig:/, "mixamorig"),
      bone.replace(/^mixamorig(?!:)/, "mixamorig:"),
    ];
    let hit: string | null = null;
    for (const v of variants) {
      if (boneNames.has(v)) {
        hit = v;
        break;
      }
    }
    if (!hit) {
      const tok = normalizeBoneToken(bone);
      hit = tokenMap.get(tok) ?? aliasToBone.get(tok) ?? null;
    }
    if (!hit) continue;
    const c = tr.clone();
    c.name = `${hit}.${prop}`;
    tracks.push(c);
  }
  return new THREE.AnimationClip(clip.name || "rebound", clip.duration, tracks);
}

/** Prepare clip for grounded Mixamo NPC: rebind + strip hip root translation. */
export function prepareMixamoClip(
  raw: THREE.AnimationClip,
  boneNames: Set<string>,
  name: string,
): THREE.AnimationClip {
  const rebound = rebindClipToBones(raw, boneNames);
  rebound.name = name;
  return stripHipRootPositionTracks(rebound);
}

async function loadMotionClips(urls: string[]): Promise<THREE.AnimationClip[]> {
  let last: unknown = null;
  for (const url of urls) {
    try {
      if (/\.json$/i.test(url)) {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
        const data = await res.json();
        const clip = THREE.AnimationClip.parse(data);
        if (clip?.tracks?.length) {
          console.info(
            "[mixamoMotionPack] json clip",
            url,
            "tracks",
            clip.tracks.length,
          );
          return [clip];
        }
      } else if (/\.glb|\.gltf/i.test(url)) {
        const gltf = await gltfLoader.loadAsync(url);
        const clips = (gltf.animations ?? []).map((c) => c.clone());
        if (clips.length) {
          console.info("[mixamoMotionPack] clips from", url, clips.length);
          return clips;
        }
      } else {
        const fbx = (await fbxLoader.loadAsync(url)) as THREE.Group;
        const clips = (fbx.animations ?? []).map((c) => c.clone());
        if (clips.length) {
          console.info("[mixamoMotionPack] clips from", url, clips.length);
          return clips;
        }
      }
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error
    ? last
    : new Error(`no motion clips loaded: ${urls[0]}`);
}

// ─── SharedClipLibrary (load once, share across mixers) ────────────────────

export interface MixamoRigBundle {
  /** Original template (do not put in scene — always clone) */
  templateRoot: THREE.Group;
  skeleton: THREE.Skeleton;
  bones: THREE.Bone[];
  boneNames: Set<string>;
  /** Semantic → prepared clip (shared; each mixer gets own Action) */
  clips: Partial<Record<MotionRole, THREE.AnimationClip>> & {
    idle: THREE.AnimationClip;
    walk: THREE.AnimationClip;
    run: THREE.AnimationClip;
  };
  /** Quality report */
  report: {
    boneCount: number;
    clipRoles: MotionRole[];
    idleTracks: number;
    walkTracks: number;
  };
}

let bundlePromise: Promise<MixamoRigBundle> | null = null;

const CORE_ROLES: MotionRole[] = ["idle", "walk", "run"];
const OPTIONAL_ROLES: MotionRole[] = [
  "walk_back",
  "walk_left",
  "walk_right",
  "run_back",
  "run_left",
  "run_right",
  "run_stop",
  "turn_left",
  "turn_right",
];

/**
 * Load Ra Calvin skeleton + full motion package once.
 * Clips are prepared (rebound + hip-root stripped) for Mixamo bone names.
 */
export async function loadMixamoRigBundle(): Promise<MixamoRigBundle> {
  if (!bundlePromise) {
    bundlePromise = (async () => {
      const gltf = await gltfLoader.loadAsync(RACALVIN_SSOT);
      const templateRoot = gltf.scene as THREE.Group;
      const skinned = firstSkinned(templateRoot);
      if (!skinned?.skeleton) {
        throw new Error(
          "racalvin-king.glb has no Mixamo skeleton — cannot rig lords",
        );
      }
      const bones = collectBones(templateRoot);
      const boneNames = boneNameSet(bones);
      if (bones.length < 20) {
        console.warn(
          "[mixamoMotionPack] thin bone set",
          bones.length,
          bones.map((b) => b.name).slice(0, 12),
        );
      }

      const clips: MixamoRigBundle["clips"] = {
        idle: null as unknown as THREE.AnimationClip,
        walk: null as unknown as THREE.AnimationClip,
        run: null as unknown as THREE.AnimationClip,
      };

      // Core loco required
      const [idleRaw, walkRaw, runRaw] = await Promise.all([
        loadMotionClips(MOTION_PACK.idle),
        loadMotionClips(MOTION_PACK.walk),
        loadMotionClips(MOTION_PACK.run).catch(() => [] as THREE.AnimationClip[]),
      ]);

      const fallback =
        idleRaw[0] ||
        gltf.animations[0] ||
        new THREE.AnimationClip("empty", 1, []);

      clips.idle = prepareMixamoClip(idleRaw[0] || fallback, boneNames, "idle");
      clips.walk = prepareMixamoClip(
        walkRaw[0] || idleRaw[0] || fallback,
        boneNames,
        "walk",
      );
      clips.run = prepareMixamoClip(
        runRaw[0] || walkRaw[0] || idleRaw[0] || fallback,
        boneNames,
        "run",
      );

      // Optional pack members — best-effort (don't fail bundle)
      await Promise.all(
        OPTIONAL_ROLES.map(async (role) => {
          try {
            const raws = await loadMotionClips(MOTION_PACK[role]);
            if (raws[0]) {
              clips[role] = prepareMixamoClip(raws[0], boneNames, role);
            }
          } catch {
            /* optional */
          }
        }),
      );

      const clipRoles = Object.keys(clips).filter(
        (k) => clips[k as MotionRole],
      ) as MotionRole[];

      const report = {
        boneCount: bones.length,
        clipRoles,
        idleTracks: clips.idle.tracks.length,
        walkTracks: clips.walk.tracks.length,
      };
      console.info(
        `[mixamoMotionPack] SSOT ready bones=${report.boneCount} roles=${clipRoles.join(",")} idleT=${report.idleTracks} walkT=${report.walkTracks}`,
      );
      if (report.idleTracks < 8 || report.walkTracks < 8) {
        console.warn(
          "[mixamoMotionPack] thin tracks — check bone name rebind",
          [...boneNames].slice(0, 10),
        );
      }

      return {
        templateRoot,
        skeleton: skinned.skeleton,
        bones,
        boneNames,
        clips,
        report,
      };
    })();
  }
  return bundlePromise;
}

// ─── Auto-skin (static mesh → Mixamo skeleton) ─────────────────────────────

/**
 * Auto-skin a static BufferGeometry onto a Mixamo skeleton (k-nearest bones).
 * Vertex weights are inverse-distance over the k nearest influence bones.
 * Used when offline Blender bone-heat leaves skins=0 (scourge / john wayne).
 */
export function autoSkinStaticMesh(
  sourceMesh: THREE.Mesh,
  skeleton: THREE.Skeleton,
  k = 4,
): THREE.SkinnedMesh {
  sourceMesh.updateWorldMatrix(true, false);
  const geom = sourceMesh.geometry.clone();
  // Bake mesh world transform so verts share skeleton bind space
  geom.applyMatrix4(sourceMesh.matrixWorld);
  const g = geom.index ? geom.toNonIndexed() : geom;
  const pos = g.attributes.position as THREE.BufferAttribute;
  const n = pos.count;
  const skinIndex = new THREE.BufferAttribute(new Uint16Array(n * 4), 4);
  const skinWeight = new THREE.BufferAttribute(new Float32Array(n * 4), 4);

  skeleton.pose();
  skeleton.bones.forEach((b) => b.updateWorldMatrix(true, false));
  const boneWorld = skeleton.bones.map((b) => {
    const p = new THREE.Vector3();
    b.getWorldPosition(p);
    return p;
  });

  // Prefer deformation bones (skip helpers / finger tips / ends)
  const infl = skeleton.bones
    .map((b, i) => ({ b, i, name: b.name }))
    .filter(
      ({ name }) =>
        /hips|spine|leg|arm|forearm|upleg|lowleg|thigh|calf|foot|hand|shoulder|neck|head|chest|clavicle|toe/i.test(
          name,
        ) && !/end$|tip|nub|twist/i.test(name),
    );
  // Prefer body over fingers for primary weights
  const bodyFirst = infl.filter(
    ({ name }) => !/thumb|index|middle|ring|pinky|finger/i.test(name),
  );
  const candidates =
    bodyFirst.length >= 12 ? bodyFirst : infl.length > 0 ? infl : skeleton.bones.map((b, i) => ({ b, i, name: b.name }));

  const v = new THREE.Vector3();
  const dists: { i: number; d: number }[] = [];
  const idxArr = skinIndex.array as Uint16Array;
  const wArr = skinWeight.array as Float32Array;
  for (let vi = 0; vi < n; vi++) {
    v.fromBufferAttribute(pos, vi);
    dists.length = 0;
    for (const c of candidates) {
      dists.push({ i: c.i, d: v.distanceToSquared(boneWorld[c.i]!) });
    }
    dists.sort((a, b) => a.d - b.d);
    const top = dists.slice(0, Math.min(k, dists.length));
    let sum = 0;
    const inv: number[] = [];
    for (const t of top) {
      const w = 1 / Math.max(Math.sqrt(t.d), 1e-3);
      inv.push(w);
      sum += w;
    }
    for (let j = 0; j < 4; j++) {
      const base = vi * 4 + j;
      if (j < top.length) {
        idxArr[base] = top[j]!.i;
        wArr[base] = inv[j]! / sum;
      } else {
        idxArr[base] = top[0]?.i ?? 0;
        wArr[base] = j === 0 ? 1 : 0;
      }
    }
  }
  g.setAttribute("skinIndex", skinIndex);
  g.setAttribute("skinWeight", skinWeight);

  const mat = sourceMesh.material
    ? Array.isArray(sourceMesh.material)
      ? sourceMesh.material.map((m) => m.clone())
      : sourceMesh.material.clone()
    : new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.7 });

  const skinned = new THREE.SkinnedMesh(g, mat);
  skinned.name = sourceMesh.name || "auto_skinned";
  skinned.castShadow = true;
  skinned.receiveShadow = true;
  skinned.bind(skeleton, skeleton.bones[0]?.parent?.matrixWorld ?? new THREE.Matrix4());
  skinned.frustumCulled = false;
  skinned.normalizeSkinWeights();
  return skinned;
}

// ─── Locomotion wiring (LocomotionCore-compatible surface) ─────────────────

export interface RiggedLordResult {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  idleAction: THREE.AnimationAction;
  walkAction: THREE.AnimationAction;
  runAction: THREE.AnimationAction | null;
  /** All bound actions by role (shared clips, per-mixer actions) */
  actions: Partial<Record<MotionRole, THREE.AnimationAction>>;
  heightM: number;
  pipeline: string;
  /** Call setGait every frame: moving + speed01 0..1 */
  setGait: (moving: boolean, speed01?: number) => void;
}

function bindLocoActions(
  mixer: THREE.AnimationMixer,
  clips: MixamoRigBundle["clips"],
): {
  idleAction: THREE.AnimationAction;
  walkAction: THREE.AnimationAction;
  runAction: THREE.AnimationAction | null;
  actions: Partial<Record<MotionRole, THREE.AnimationAction>>;
  setGait: (moving: boolean, speed01?: number) => void;
} {
  const actions: Partial<Record<MotionRole, THREE.AnimationAction>> = {};
  for (const role of Object.keys(clips) as MotionRole[]) {
    const c = clips[role];
    if (!c) continue;
    const a = mixer.clipAction(c);
    a.setLoop(THREE.LoopRepeat, Infinity);
    a.setEffectiveWeight(0);
    a.play();
    actions[role] = a;
  }
  const idleAction = actions.idle!;
  const walkAction = actions.walk!;
  const runAction = actions.run ?? null;
  idleAction.setEffectiveWeight(1);

  // Continuous gait (idle ∩ walk ∩ run) — mirrors LocomotionCore continuousGait
  const setGait = (moving: boolean, speed01 = 0) => {
    const s = moving ? Math.max(0, Math.min(1, speed01 || 0.55)) : 0;
    // bands: idle@0 / walk@0.4 / run@1
    let wIdle = 0;
    let wWalk = 0;
    let wRun = 0;
    if (s < 0.05) {
      wIdle = 1;
    } else if (s < 0.55) {
      const t = (s - 0.05) / 0.5;
      wIdle = 1 - t;
      wWalk = t;
    } else {
      const t = (s - 0.55) / 0.45;
      wWalk = 1 - t;
      wRun = t;
    }
    idleAction.setEffectiveWeight(wIdle);
    walkAction.setEffectiveWeight(wWalk);
    if (runAction) runAction.setEffectiveWeight(wRun);
    else if (wRun > 0) walkAction.setEffectiveWeight(wWalk + wRun);
  };

  return { idleAction, walkAction, runAction, actions, setGait };
}

/**
 * Build a playable lord:
 *   - Ra Calvin: SkeletonUtils.clone of native Mixamo skin
 *   - Others: clone Mixamo skeleton from Ra Calvin + auto-skin static mesh
 *   - Shared motion-pack clips on a private mixer
 */
export async function buildRiggedLordRoot(opts: {
  glbUrl: string;
  color: string;
  preferSkinnedGlb?: boolean;
  lordId?: string;
}): Promise<RiggedLordResult> {
  const bundle = await loadMixamoRigBundle();

  const gltf = await gltfLoader.loadAsync(opts.glbUrl);
  const scene = gltf.scene as THREE.Group;
  const nativeSkin = firstSkinned(scene);
  // Only treat as native if skin has real weights (some "rigged" exports have skins=0)
  const hasRealSkin =
    !!nativeSkin?.skeleton &&
    !!nativeSkin.geometry.getAttribute("skinWeight") &&
    (nativeSkin.geometry.getAttribute("skinWeight") as THREE.BufferAttribute)
      .count > 0;

  let animRoot: THREE.Group;
  let pipeline: string;
  let mixerRoot: THREE.Object3D;

  if (hasRealSkin && opts.preferSkinnedGlb !== false) {
    // Native Mixamo (Ra Calvin path) — clone so we don't mutate the SSOT template
    animRoot = cloneSkinned(scene) as THREE.Group;
    mixerRoot = animRoot;
    pipeline = "native-mixamo-skin";
  } else {
    // Static / failed-skin mesh → clone Ra Calvin Mixamo hierarchy, hide template mesh,
    // align mesh to Mixamo body box, then auto-skin onto the cloned skeleton.
    const tmpl = cloneSkinned(bundle.templateRoot) as THREE.Group;
    tmpl.updateMatrixWorld(true);
    const tmplBox = new THREE.Box3().setFromObject(tmpl);
    const tmplSize = tmplBox.getSize(new THREE.Vector3());
    const tmplH = Math.max(tmplSize.y, 0.01);

    tmpl.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.visible = false;
        o.castShadow = false;
      }
    });
    const tmplSkin = firstSkinned(tmpl);
    if (!tmplSkin?.skeleton) {
      throw new Error("SkeletonUtils.clone lost Mixamo skeleton");
    }

    // Prefer non-skinned mesh; failed-skin "rigged" GLBs still supply usable geo.
    const sourceMesh = firstMesh(scene);
    if (!sourceMesh) throw new Error(`no mesh in pirate GLB: ${opts.glbUrl}`);

    // Align mesh into Mixamo bind space BEFORE weighting (critical for k-NN quality)
    scene.updateMatrixWorld(true);
    const meshRoot = new THREE.Group();
    meshRoot.add(scene);
    meshRoot.updateMatrixWorld(true);
    const meshBox = new THREE.Box3().setFromObject(meshRoot);
    const meshSize = meshBox.getSize(new THREE.Vector3());
    const meshH = Math.max(meshSize.y, 0.01);
    const s = tmplH / meshH;
    meshRoot.scale.setScalar(s);
    meshRoot.updateMatrixWorld(true);
    const meshBox2 = new THREE.Box3().setFromObject(meshRoot);
    // Feet on same Y as template feet; center XZ on template center
    const tmplCenter = tmplBox.getCenter(new THREE.Vector3());
    const meshCenter = meshBox2.getCenter(new THREE.Vector3());
    meshRoot.position.x += tmplCenter.x - meshCenter.x;
    meshRoot.position.z += tmplCenter.z - meshCenter.z;
    meshRoot.position.y += tmplBox.min.y - meshBox2.min.y;
    meshRoot.updateMatrixWorld(true);

    // Refresh source mesh world after alignment
    sourceMesh.updateWorldMatrix(true, false);
    const skinned = autoSkinStaticMesh(sourceMesh, tmplSkin.skeleton, 4);

    const mats = Array.isArray(skinned.material)
      ? skinned.material
      : [skinned.material];
    for (const m of mats) {
      const sm = m as THREE.MeshStandardMaterial;
      if (sm.color) sm.color.lerp(new THREE.Color(opts.color), 0.2);
      sm.skinning = true;
    }

    // Best practice: SkinnedMesh sibling to armature, bound to skeleton bones
    const wrap = new THREE.Group();
    wrap.name = `mixamo_auto_${opts.lordId ?? "lord"}`;
    wrap.add(tmpl);
    wrap.add(skinned);
    animRoot = wrap;
    mixerRoot = tmpl; // bones live under tmpl — mixer must target that tree
    pipeline = "auto-skin-kNN-mixamo-ssot";
  }

  fitHeight(animRoot, PIRATE_HEIGHT_M);

  const mixer = new THREE.AnimationMixer(mixerRoot);
  const loco = bindLocoActions(mixer, bundle.clips);
  // Prime first frame so we never flash bind pose / T-pose
  mixer.update(1 / 30);

  console.info(
    `[mixamoMotionPack] lord pipeline=${pipeline} idleW=${loco.idleAction.getEffectiveWeight()} tracks=${bundle.clips.idle.tracks.length}`,
  );

  return {
    root: animRoot,
    mixer,
    idleAction: loco.idleAction,
    walkAction: loco.walkAction,
    runAction: loco.runAction,
    actions: loco.actions,
    heightM: PIRATE_HEIGHT_M,
    pipeline,
    setGait: loco.setGait,
  };
}
