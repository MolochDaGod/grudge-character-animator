import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

// ─────────────────────────────────────────────────────────────────────────────
// Mixamo → Bip001 bone name map
//
// Keys   = Mixamo bone names after FBXLoader processing
//          (FBXLoader strips the colon: "mixamorig:Hips" → "mixamorigHips")
// Values = Bip001 bone names in the character skeleton
//          (FBXLoader converts spaces to underscores: "Bip001 Pelvis" → "Bip001_Pelvis")
//
// Spine1/Spine2 deliberately omitted: Bip001 has only one Spine bone, mapping
// two Mixamo spines would create duplicate tracks for the same target.
// ─────────────────────────────────────────────────────────────────────────────
const MIXAMO_TO_BIP001: Record<string, string> = {
  mixamorigHips:          "Bip001_Pelvis",
  mixamorigSpine:         "Bip001_Spine",
  mixamorigNeck:          "Bip001_Neck",
  mixamorigHead:          "Bip001_Head",
  mixamorigLeftShoulder:  "Bip001_L_Clavicle",
  mixamorigLeftArm:       "Bip001_L_UpperArm",
  mixamorigLeftForeArm:   "Bip001_L_Forearm",
  mixamorigLeftHand:      "Bip001_L_Hand",
  mixamorigRightShoulder: "Bip001_R_Clavicle",
  mixamorigRightArm:      "Bip001_R_UpperArm",
  mixamorigRightForeArm:  "Bip001_R_Forearm",
  mixamorigRightHand:     "Bip001_R_Hand",
  mixamorigLeftUpLeg:     "Bip001_L_Thigh",
  mixamorigLeftLeg:       "Bip001_L_Calf",
  mixamorigLeftFoot:      "Bip001_L_Foot",
  mixamorigLeftToeBase:   "Bip001_L_Toe0",
  mixamorigRightUpLeg:    "Bip001_R_Thigh",
  mixamorigRightLeg:      "Bip001_R_Calf",
  mixamorigRightFoot:     "Bip001_R_Foot",
  mixamorigRightToeBase:  "Bip001_R_Toe0",
};

// ─────────────────────────────────────────────────────────────────────────────
// Reference Mixamo skeleton — loaded ONCE from the skinned Barbarian FBX.
//
// WHY use a skinned reference model instead of computing bind pose from each
// animation FBX:
//   • Animation-only ("MotionOnly") Mixamo FBXs carry no boneInverses.  We
//     would have to call updateWorldMatrix + calculateInverses to estimate
//     them — but the FBX group is never added to the R3F scene so its world
//     matrix chain may be identity, giving a flat bind pose.
//   • The skinned reference model (model (2).fbx = Barbarian with Mixamo rig)
//     stores the EXACT boneInverses from the original skinning operation.
//     These are the ground-truth bind-pose matrices the retargeter needs.
// ─────────────────────────────────────────────────────────────────────────────
const MIXAMO_REF_URL = "/anims/mixamo_ref.fbx";

let mixamoRefSkeleton: THREE.Skeleton | null = null;
let mixamoRefLoading = false;
const mixamoRefCallbacks: Array<(sk: THREE.Skeleton | null) => void> = [];

function loadMixamoRef(onReady: (sk: THREE.Skeleton | null) => void) {
  if (mixamoRefSkeleton) { onReady(mixamoRefSkeleton); return; }
  mixamoRefCallbacks.push(onReady);
  if (mixamoRefLoading) return;

  mixamoRefLoading = true;
  const loader = new FBXLoader();
  loader.load(
    MIXAMO_REF_URL,
    (fbx) => {
      // The reference model is the skinned Barbarian — find the first SkinnedMesh's skeleton.
      let sk: THREE.Skeleton | null = null;
      fbx.traverse((obj) => {
        if (!sk && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
          sk = (obj as THREE.SkinnedMesh).skeleton;
        }
      });
      if (!sk) {
        // Fallback: reconstruct from bare bones
        const bones: THREE.Bone[] = [];
        fbx.traverse((obj) => {
          if ((obj as THREE.Bone).isBone) bones.push(obj as THREE.Bone);
        });
        bones.sort((a, b) => {
          const aRoot = !(a.parent as THREE.Bone | null)?.isBone ? -1 : 1;
          const bRoot = !(b.parent as THREE.Bone | null)?.isBone ? -1 : 1;
          return aRoot - bRoot;
        });
        if (bones.length) {
          bones[0].updateWorldMatrix(true, true);
          sk = new THREE.Skeleton(bones);
        }
      }
      if (sk) {
        console.log(
          `[MixamoRef] Loaded — ${(sk as THREE.Skeleton).bones.length} bones, ` +
          `root="${(sk as THREE.Skeleton).bones[0]?.name}"`
        );
      } else {
        console.warn("[MixamoRef] No skeleton found in reference model");
      }
      mixamoRefSkeleton = sk;
      mixamoRefLoading = false;
      mixamoRefCallbacks.splice(0).forEach((cb) => cb(sk));
    },
    undefined,
    (err) => {
      console.error("[MixamoRef] Failed to load reference skeleton:", err);
      mixamoRefLoading = false;
      mixamoRefCallbacks.splice(0).forEach((cb) => cb(null));
    }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Self-contained Mixamo → Bip001 quaternion retargeter
//
// Formula (per the AnimationRetargeting derivation):
//   trgLocal = L * srcLocal * R
//   L = inv(bindTrgWorldParent) * bindSrcWorldParent
//   R = inv(bindSrcWorld)       * bindTrgWorld
//   bindWorldQuat[i] = rotation part of inv(boneInverses[i])
//
// Parent lookup is name-based (not object-identity) so it works regardless of
// whether FBXLoader stores skeleton.bones as the actual scene-graph bone
// instances or as detached clones.
// ─────────────────────────────────────────────────────────────────────────────

function bindQuat(skeleton: THREE.Skeleton, idx: number): THREE.Quaternion {
  if (idx < 0) return new THREE.Quaternion(); // identity (no parent)
  const q = new THREE.Quaternion();
  skeleton.boneInverses[idx].clone().invert().decompose(
    new THREE.Vector3(), q, new THREE.Vector3()
  );
  return q;
}

function boneIdx(skeleton: THREE.Skeleton, name: string): number {
  return skeleton.bones.findIndex((b) => b.name === name);
}

/** Name-based parent lookup — identity-check-free. */
function parentIdx(skeleton: THREE.Skeleton, i: number): number {
  const parentName = skeleton.bones[i]?.parent?.name;
  if (!parentName) return -1;
  return skeleton.bones.findIndex((b) => b.name === parentName);
}

/**
 * Strip Armature hierarchy prefix and property suffix from a track name.
 *   "mixamorigHips.quaternion"          → "mixamorigHips"
 *   "Armature|mixamorigHips.quaternion" → "mixamorigHips"
 */
function trackBoneName(name: string): string {
  const lastDot = name.lastIndexOf(".");
  const withoutProp = lastDot >= 0 ? name.slice(0, lastDot) : name;
  const pipeIdx = withoutProp.lastIndexOf("|");
  return pipeIdx >= 0 ? withoutProp.slice(pipeIdx + 1) : withoutProp;
}

function retargetMixamoClip(
  srcClip: THREE.AnimationClip,
  srcSkeleton: THREE.Skeleton,  // Mixamo reference skeleton (with real boneInverses)
  trgSkeleton: THREE.Skeleton,  // Bip001 character skeleton
  boneNameMap: Record<string, string>
): THREE.AnimationClip {
  // Pre-compute one (L, R, trgName) correction per mapped src bone.
  type Correction = { left: THREE.Quaternion; right: THREE.Quaternion; trgName: string };
  const corrections = new Map<number, Correction>();

  for (const [srcName, trgName] of Object.entries(boneNameMap)) {
    const si = boneIdx(srcSkeleton, srcName);
    const ti = boneIdx(trgSkeleton, trgName);
    if (si < 0 || ti < 0) continue;

    const bindSrc    = bindQuat(srcSkeleton, si);
    const bindSrcPar = bindQuat(srcSkeleton, parentIdx(srcSkeleton, si));
    const bindTrg    = bindQuat(trgSkeleton, ti);
    const bindTrgPar = bindQuat(trgSkeleton, parentIdx(trgSkeleton, ti));

    const R = bindSrc.clone().invert().multiply(bindTrg);
    const L = bindTrgPar.clone().invert().multiply(bindSrcPar);
    corrections.set(si, { left: L, right: R, trgName });
  }

  console.log(
    `[retarget] ${corrections.size} bone pairs, ${srcClip.tracks.length} src tracks` +
    ` | srcBones[0]="${srcSkeleton.bones[0]?.name}", trgBones[0]="${trgSkeleton.bones[0]?.name}"`
  );
  if (corrections.size < 8) {
    // Dump ALL target bone names so we can fix the map
    console.log("[retarget] ALL trg bones:", trgSkeleton.bones.map(b => b.name).join(" | "));
    console.log("[retarget] ALL src bones:", srcSkeleton.bones.map(b => b.name).join(" | "));
  }

  const trgTracks: THREE.KeyframeTrack[] = [];
  const q = new THREE.Quaternion();

  for (const track of srcClip.tracks) {
    const srcBoneName = trackBoneName(track.name);

    // ── Quaternion tracks ─────────────────────────────────────────────────
    if (track.name.endsWith(".quaternion")) {
      const si = boneIdx(srcSkeleton, srcBoneName);
      if (si < 0) continue;
      const corr = corrections.get(si);
      if (!corr) continue;

      const sv = track.values;
      const tv = new Float32Array(sv.length);
      for (let i = 0; i < sv.length; i += 4) {
        q.set(sv[i], sv[i + 1], sv[i + 2], sv[i + 3]);
        q.premultiply(corr.left).multiply(corr.right);
        tv[i] = q.x; tv[i + 1] = q.y; tv[i + 2] = q.z; tv[i + 3] = q.w;
      }
      trgTracks.push(
        new THREE.QuaternionKeyframeTrack(
          `${corr.trgName}.quaternion`,
          track.times.slice(),
          tv
        )
      );
    }

    // ── Root bone position (hip bob / root-motion) ─────────────────────
    if (track.name.endsWith(".position")) {
      const si = boneIdx(srcSkeleton, srcBoneName);
      if (si < 0) continue;
      const corr = corrections.get(si);
      if (!corr) continue; // skip unmapped bones

      // Scale root Y from Mixamo bind-pose height to Bip001 bind-pose height
      const srcRootPos = new THREE.Vector3();
      srcSkeleton.boneInverses[si].clone().invert().decompose(
        srcRootPos, new THREE.Quaternion(), new THREE.Vector3()
      );
      const trgRootIdx = boneIdx(trgSkeleton, corr.trgName);
      const trgRootPos = new THREE.Vector3();
      if (trgRootIdx >= 0) {
        trgSkeleton.boneInverses[trgRootIdx].clone().invert().decompose(
          trgRootPos, new THREE.Quaternion(), new THREE.Vector3()
        );
      }
      const scaleY = srcRootPos.y !== 0 ? trgRootPos.y / srcRootPos.y : 1;

      const sv = track.values;
      const tv = new Float32Array(sv.length);
      for (let i = 0; i < sv.length; i += 3) {
        tv[i]     = sv[i]     * scaleY;
        tv[i + 1] = sv[i + 1] * scaleY;
        tv[i + 2] = sv[i + 2] * scaleY;
      }
      trgTracks.push(
        new THREE.VectorKeyframeTrack(
          `${corr.trgName}.position`,
          track.times.slice(),
          tv
        )
      );
    }
  }

  console.log(`[retarget] → ${trgTracks.length} retargeted tracks`);
  return new THREE.AnimationClip(srcClip.name, -1, trgTracks);
}

// ─────────────────────────────────────────────────────────────────────────────

interface AnimationLoaderProps {
  mixer: THREE.AnimationMixer | null;
  skeleton: THREE.Skeleton | null;
  anim: AppAnimClip;
  speed: number;
  currentActionRef: React.MutableRefObject<THREE.AnimationAction | null>;
}

export function AnimationLoader({
  mixer,
  skeleton,
  anim,
  speed,
  currentActionRef,
}: AnimationLoaderProps) {
  const { setLoadError, setAnimFrameCount, setClipMeta } = useCharacterStore();
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!mixer || !skeleton) return;

    cancelledRef.current = false;
    const loader = new FBXLoader();

    loader.load(
      anim.file,
      (fbx) => {
        if (cancelledRef.current) return;

        const sourceClip = fbx.animations[0];
        if (!sourceClip) {
          setLoadError(`No animation data in: ${anim.name}`);
          return;
        }

        setClipMeta(anim.file, { duration: sourceClip.duration });

        const isMixamo = sourceClip.tracks.some((t) =>
          /^mixamorig/i.test(trackBoneName(t.name))
        );
        console.log(
          `[AnimLoader] "${anim.name}" — ${sourceClip.tracks.length} tracks, ` +
          `${sourceClip.duration.toFixed(2)}s, type=${isMixamo ? "Mixamo" : "Native"}`
        );

        if (isMixamo) {
          // Load the reference skeleton (Mixamo Barbarian with boneInverses)
          loadMixamoRef((refSkeleton) => {
            if (cancelledRef.current) return;

            if (!refSkeleton) {
              setLoadError(`Missing Mixamo reference skeleton for: ${anim.name}`);
              return;
            }

            const finalClip = retargetMixamoClip(
              sourceClip,
              refSkeleton,
              skeleton,
              MIXAMO_TO_BIP001
            );

            if (finalClip.tracks.length === 0) {
              setLoadError(
                `Retargeting produced 0 tracks for "${anim.name}" — ` +
                `check MIXAMO_TO_BIP001 bone name map`
              );
              return;
            }

            playClip(finalClip);
          });
        } else {
          // Native Bip001 clip — AnimationMixer binds by bone name automatically
          console.log(`[AnimLoader] Native Bip001 — ${sourceClip.tracks.length} tracks`);
          playClip(sourceClip);
        }

        function playClip(clip: THREE.AnimationClip) {
          if (cancelledRef.current) return;

          const maxKeys = clip.tracks.reduce(
            (m, t) => Math.max(m, t.times.length), 0
          );
          setAnimFrameCount(
            maxKeys > 1 ? maxKeys : Math.round(clip.duration * 30)
          );

          const { animOverdrive } = useCharacterStore.getState();
          const action = mixer!.clipAction(clip);
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
          action.timeScale = speed * (animOverdrive / 50);

          if (currentActionRef.current && currentActionRef.current !== action) {
            currentActionRef.current.fadeOut(0.25);
            action.reset().fadeIn(0.25).play();
          } else {
            action.reset().play();
          }

          console.log(
            `[AnimLoader] ✓ Playing "${anim.name}" ` +
            `timeScale=${action.timeScale.toFixed(2)}`
          );
          currentActionRef.current = action;
          setLoadError(null);
        }
      },
      undefined,
      (err) => {
        if (!cancelledRef.current) {
          setLoadError(`Failed to load: ${anim.name}`);
          console.error("[AnimLoader] Load error:", err);
        }
      }
    );

    return () => { cancelledRef.current = true; };
    // animOverdrive intentionally NOT a dep — overdrive changes handled in Scene.tsx
  }, [mixer, skeleton, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta]);

  return null;
}
