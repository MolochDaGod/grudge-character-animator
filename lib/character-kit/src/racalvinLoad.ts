import * as THREE from "three";
import { assetLoadError, createFbxLoader, createGltfLoader, resolveAssetUrl } from "./assetBase";
import {
  captureSourceRest,
  makeAdditiveOverlay,
  type CharacterAnimProfile,
  type LoadedHeavy,
  toonifyCharacterMesh,
} from "./heavyLoad";
import { toRotationOnlyClip } from "./anims";
import {
  racalvinClipUrl,
  type RacalvinClip,
} from "./racalvinClips";

const RACALVIN_URL = "/assets/danger/racalvin.glb";
const TARGET_HEIGHT = 1.8;

export type LoadedRacalvin = LoadedHeavy;

const racalvinRest = new Map<string, THREE.Quaternion>();

/** Mixamo FBXLoader bone names → Racalvin Meshy biped. */
const MIXAMO_TO_RAC: Record<string, string> = {
  mixamorigHips: "Hips",
  mixamorigSpine: "Spine",
  mixamorigSpine1: "Spine01",
  mixamorigSpine2: "Spine02",
  mixamorigNeck: "neck",
  mixamorigHead: "Head",
  mixamorigLeftShoulder: "LeftShoulder",
  mixamorigLeftArm: "LeftArm",
  mixamorigLeftForeArm: "LeftForeArm",
  mixamorigLeftHand: "LeftHand",
  mixamorigRightShoulder: "RightShoulder",
  mixamorigRightArm: "RightArm",
  mixamorigRightForeArm: "RightForeArm",
  mixamorigRightHand: "RightHand",
  mixamorigLeftUpLeg: "LeftUpLeg",
  mixamorigLeftLeg: "LeftLeg",
  mixamorigLeftFoot: "LeftFoot",
  mixamorigRightUpLeg: "RightUpLeg",
  mixamorigRightLeg: "RightLeg",
  mixamorigRightFoot: "RightFoot",
};

/** Leg bones bind raw after torso re-anchor (matches RAC→mixamorig guard). */
const RAC_LEG_BONE = /(?:UpLeg|Leg|Foot)$/;

/** Meshy native clip bones → Racalvin GLB (identity; Armature dropped). */
const NATIVE_TO_RAC: Record<string, string> = {
  Hips: "Hips",
  Spine: "Spine",
  Spine01: "Spine01",
  Spine02: "Spine02",
  neck: "neck",
  Head: "Head",
  LeftShoulder: "LeftShoulder",
  LeftArm: "LeftArm",
  LeftForeArm: "LeftForeArm",
  LeftHand: "LeftHand",
  RightShoulder: "RightShoulder",
  RightArm: "RightArm",
  RightForeArm: "RightForeArm",
  RightHand: "RightHand",
  LeftUpLeg: "LeftUpLeg",
  LeftLeg: "LeftLeg",
  LeftFoot: "LeftFoot",
  RightUpLeg: "RightUpLeg",
  RightLeg: "RightLeg",
  RightFoot: "RightFoot",
};

export function captureRacalvinRest(root: THREE.Object3D): void {
  root.traverse((node) => {
    const bone = node as THREE.Bone;
    if (bone.isBone && !racalvinRest.has(bone.name)) {
      racalvinRest.set(bone.name, bone.quaternion.clone());
    }
  });
}

/** Drop every position/scale track — bone lengths come from the Meshy rig. */
function rotationOnlyLocomotion(clip: THREE.AnimationClip): THREE.AnimationClip {
  return toRotationOnlyClip(clip);
}

/**
 * Re-anchor an FBX clip onto the Racalvin GLB rest.
 *
 * The Meshy GLB bind (hips pitched ~125°) differs from the locomotion/shooter FBX
 * export (hips near upright). Applying clip rotations raw twists legs backward on
 * Y. Torso/arm bones always get `Rt · inv(Rs) · q`. Native loco/shooter legs pass
 * through by rename only (same rule as `retargetRacClip` on Heavy). Mixamo pistol/
 * special packs also re-anchor legs — raw mixamorig leg rotations otherwise lift
 * feet ~0.65 m off the ground on the pitched Meshy bind.
 */
export function retargetFbxToRacalvin(
  clip: THREE.AnimationClip,
  srcRest: Map<string, THREE.Quaternion>,
  boneMap: Record<string, string>,
  /** Mixamo pistol/special packs need leg re-anchor; native loco/shooter legs bind raw. */
  correctLegs = false,
): THREE.AnimationClip {
  const kept: THREE.KeyframeTrack[] = [];
  const correction = new THREE.Quaternion();
  const q = new THREE.Quaternion();
  for (const track of clip.tracks) {
    const dot = track.name.indexOf(".");
    const bone = dot >= 0 ? track.name.slice(0, dot) : track.name;
    const prop = dot >= 0 ? track.name.slice(dot) : "";
    const mapped = boneMap[bone];
    if (!mapped || !racalvinRest.has(mapped)) continue;
    if (prop === ".position" || prop === ".scale") continue;
    if (prop === ".quaternion") {
      const Rs = srcRest.get(bone);
      const Rt = racalvinRest.get(mapped);
      if (Rs && Rt && (correctLegs || !RAC_LEG_BONE.test(mapped))) {
        correction.copy(Rt).multiply(Rs.clone().invert());
        const v = track.values;
        for (let i = 0; i + 3 < v.length; i += 4) {
          q.set(v[i], v[i + 1], v[i + 2], v[i + 3]).premultiply(correction);
          v[i] = q.x;
          v[i + 1] = q.y;
          v[i + 2] = q.z;
          v[i + 3] = q.w;
        }
      }
      track.name = mapped + prop;
      kept.push(track);
      continue;
    }
    track.name = mapped + prop;
    kept.push(track);
  }
  clip.tracks = kept;
  return clip;
}

/** @deprecated Use retargetFbxToRacalvin — kept for callers/tests. */
export function retargetMixamoToRacClip(
  clip: THREE.AnimationClip,
  srcRest: Map<string, THREE.Quaternion>,
): THREE.AnimationClip {
  return retargetFbxToRacalvin(clip, srcRest, MIXAMO_TO_RAC, true);
}

const FOOT_BONES = ["LeftFoot", "RightFoot"] as const;

function lowestFootY(root: THREE.Object3D): number | null {
  const pos = new THREE.Vector3();
  let min: number | null = null;
  root.traverse((node) => {
    const bone = node as THREE.Bone;
    if (!bone.isBone || !FOOT_BONES.includes(bone.name as (typeof FOOT_BONES)[number])) return;
    bone.getWorldPosition(pos);
    if (min === null || pos.y < min) min = pos.y;
  });
  return min;
}

function normalizeGlb(root: THREE.Object3D): void {
  root.rotation.y = 0;
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3();
  let skinned = 0;
  root.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh && node.visible) {
      box.expandByObject(node);
      skinned++;
    }
  });
  const fitBox = skinned > 0 ? box : new THREE.Box3().setFromObject(root);
  const size = fitBox.getSize(new THREE.Vector3());
  const scale = TARGET_HEIGHT / (size.y || 1);
  root.scale.setScalar(scale);
  root.updateWorldMatrix(true, true);
  const box2 = new THREE.Box3();
  root.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh && node.visible) box2.expandByObject(node);
  });
  const fit2 = skinned > 0 ? box2 : new THREE.Box3().setFromObject(root);
  const center = fit2.getCenter(new THREE.Vector3());
  const footY = lowestFootY(root);
  root.position.set(-center.x, -(footY ?? fit2.min.y), -center.z);
}

/** Bump when retarget math changes — busts session clip cache after deploy. */
const CLIP_CACHE_REV = "v4";

const clipCache = new Map<string, Promise<THREE.AnimationClip>>();

export function loadRacalvinClip(clip: RacalvinClip): Promise<THREE.AnimationClip> {
  const cacheKey = `${clip.key}:${CLIP_CACHE_REV}`;
  const cached = clipCache.get(cacheKey);
  if (cached) return cached;

  const url = resolveAssetUrl(racalvinClipUrl(clip));
  const promise = new Promise<THREE.AnimationClip>((resolve, reject) => {
    createFbxLoader().load(
      url,
      (fbx) => {
        const anim = fbx.animations[0];
        if (!anim) {
          reject(new Error(`[racalvin] no animation in clip FBX: ${url}`));
          return;
        }
        anim.name = clip.key;
        const srcRest = captureSourceRest(fbx);
        const boneMap = clip.retarget ? MIXAMO_TO_RAC : NATIVE_TO_RAC;
        let bound =
          racalvinRest.size > 0
            ? retargetFbxToRacalvin(anim, srcRest, boneMap, clip.retarget === true)
            : anim;
        if (clip.additive) {
          resolve(makeAdditiveOverlay(bound));
          return;
        }
        if (clip.inPlace) bound = rotationOnlyLocomotion(bound);
        resolve(bound);
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });

  if (racalvinRest.size > 0) clipCache.set(cacheKey, promise);
  return promise;
}

/** Load Racalvin the Pirate King (rigged Meshy GLB + staged FBX locomotion packs). */
export function loadRacalvin(): Promise<LoadedRacalvin> {
  const url = resolveAssetUrl(RACALVIN_URL);
  return new Promise((resolve, reject) => {
    createGltfLoader().load(
      url,
      (gltf) => {
        const meshNames: string[] = [];
        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh || child instanceof THREE.SkinnedMesh) {
            toonifyCharacterMesh(child);
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.name) meshNames.push(child.name);
          }
        });
        normalizeGlb(gltf.scene);
        captureRacalvinRest(gltf.scene);
        if (gltf.animations.length > 0) {
          gltf.scene.userData.gltfClips = gltf.animations;
        }
        const mixer = new THREE.AnimationMixer(gltf.scene);
        resolve({
          group: gltf.scene,
          mixer,
          meshNames,
          animProfile: "racalvin-fbx" satisfies CharacterAnimProfile,
        });
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });
}