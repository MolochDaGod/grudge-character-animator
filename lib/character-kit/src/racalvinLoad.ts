import * as THREE from "three";
import { assetLoadError, createFbxLoader, createGltfLoader, resolveAssetUrl } from "./assetBase";
import {
  captureSourceRest,
  makeAdditiveOverlay,
  type CharacterAnimProfile,
  type LoadedHeavy,
  toonifyCharacterMesh,
} from "./heavyLoad";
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

const RAC_LEG_BONE = /(?:Leg|Foot)$/;

export function captureRacalvinRest(root: THREE.Object3D): void {
  root.traverse((node) => {
    const bone = node as THREE.Bone;
    if (bone.isBone && !racalvinRest.has(bone.name)) {
      racalvinRest.set(bone.name, bone.quaternion.clone());
    }
  });
}

function makeInPlace(clip: THREE.AnimationClip): THREE.AnimationClip {
  for (const track of clip.tracks) {
    if (!track.name.endsWith(".position")) continue;
    if (!/hips/i.test(track.name)) continue;
    const v = track.values;
    if (v.length < 3) continue;
    const x0 = v[0];
    const z0 = v[2];
    for (let i = 0; i + 2 < v.length; i += 3) {
      v[i] = x0;
      v[i + 2] = z0;
    }
  }
  return clip;
}

/** Retarget a mixamorig pistol clip onto the Racalvin Meshy biped. */
export function retargetMixamoToRacClip(
  clip: THREE.AnimationClip,
  srcRest: Map<string, THREE.Quaternion>,
): THREE.AnimationClip {
  const kept: THREE.KeyframeTrack[] = [];
  const correction = new THREE.Quaternion();
  const q = new THREE.Quaternion();
  for (const track of clip.tracks) {
    const dot = track.name.indexOf(".");
    const bone = dot >= 0 ? track.name.slice(0, dot) : track.name;
    const prop = dot >= 0 ? track.name.slice(dot) : "";
    const mapped = MIXAMO_TO_RAC[bone];
    if (!mapped) continue;
    if (prop === ".position") {
      if (/hips/i.test(bone)) continue;
      track.name = mapped + prop;
      kept.push(track);
      continue;
    }
    if (prop === ".quaternion") {
      const Rs = srcRest.get(bone);
      const Rt = racalvinRest.get(mapped);
      if (Rs && Rt && !RAC_LEG_BONE.test(mapped)) {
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
  root.position.set(-center.x, -fit2.min.y, -center.z);
}

const clipCache = new Map<string, Promise<THREE.AnimationClip>>();

export function loadRacalvinClip(clip: RacalvinClip): Promise<THREE.AnimationClip> {
  const cached = clipCache.get(clip.key);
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
        const bound = clip.retarget
          ? retargetMixamoToRacClip(anim, captureSourceRest(fbx))
          : anim;
        if (clip.additive) resolve(makeAdditiveOverlay(bound));
        else resolve(clip.inPlace ? makeInPlace(bound) : bound);
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });

  if (!clip.retarget || racalvinRest.size > 0) clipCache.set(clip.key, promise);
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