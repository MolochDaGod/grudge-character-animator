import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

// ─────────────────────────────────────────────────────────────────────────────
// Mixamo → Bip001 bone name map
//
// Keys   = bone names as they appear in the Mixamo animation FBX
//          (FBXLoader strips the "mixamorig:" colon — names become "mixamorigHips" etc.)
// Values = bone names in the character's Bip001 skeleton
//          (FBXLoader converts spaces to underscores — "Bip001 Pelvis" → "Bip001_Pelvis")
//
// Spine1 / Spine2 are intentionally omitted because the Bip001 rig has only one
// spine bone; mapping two Mixamo spines to it would create duplicate quaternion
// tracks for the same target path.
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
// extractSrcSkeleton
// ─────────────────────────────────────────────────────────────────────────────
function extractSrcSkeleton(fbx: THREE.Group): THREE.Skeleton | null {
  let found: THREE.Skeleton | null = null;
  fbx.traverse((obj) => {
    if (!found && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      found = (obj as THREE.SkinnedMesh).skeleton;
    }
  });
  if (found) return found;

  const bones: THREE.Bone[] = [];
  fbx.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) bones.push(obj as THREE.Bone);
  });
  if (bones.length === 0) return null;

  // Sort: root bone (no isBone parent) first
  bones.sort((a, b) => {
    const aRoot = !(a.parent as THREE.Bone | null)?.isBone ? -1 : 1;
    const bRoot = !(b.parent as THREE.Bone | null)?.isBone ? -1 : 1;
    return aRoot - bRoot;
  });
  bones[0].updateWorldMatrix(false, true);
  return new THREE.Skeleton(bones);
}

// ─────────────────────────────────────────────────────────────────────────────
// Self-contained Mixamo → Bip001 quaternion retargeter
//
// WHY we bypass AnimationRetargeting library:
//   • The library's cloneRawSkeleton() calls resultBones[0].updateWorldMatrix()
//     assuming bones[0] is the hierarchy root.  FBXLoader stores skeleton.bones
//     in skin-deformer order (arbitrary), so bones[0] is often a leaf like
//     "Bip001_R_Calf".
//   • The library's parent-reconstruction uses findIndexOfBone() with object
//     identity (==).  FBXLoader may store skeleton.bones as clones rather than
//     the identical scene-graph bone instances, so all parent lookups return -1.
//   • Both failures cause computeProportionRatio to dereference a null parent
//     and throw, which is caught by FBXLoader's internal try-catch and surfaced
//     as an onError call (empty {} in the console).
//
// This retargeter uses only boneInverses (guaranteed correct from FBX skin
// data) and name-based parent lookup (no identity comparisons needed).
//
// Formula (per AnimationRetargeting source):
//   trgLocal = L * srcLocal * R
//   L = inv(bindTrgWorldParent) * bindSrcWorldParent
//   R = inv(bindSrcWorld)       * bindTrgWorld
//   bindWorldQuat[i] = rotation part of inv(boneInverses[i])
// ─────────────────────────────────────────────────────────────────────────────
function bindQuat(skeleton: THREE.Skeleton, idx: number): THREE.Quaternion {
  if (idx < 0) return new THREE.Quaternion(); // identity (no parent)
  const q = new THREE.Quaternion();
  skeleton.boneInverses[idx].clone().invert().decompose(
    new THREE.Vector3(), q, new THREE.Vector3()
  );
  return q;
}

/** Find a bone by name; returns -1 if not found. */
function boneIdx(skeleton: THREE.Skeleton, name: string): number {
  return skeleton.bones.findIndex((b) => b.name === name);
}

/**
 * Find the skeleton-internal parent index for bone[i] using name matching.
 * This is identity-check-free: bone.parent?.name is compared against bone
 * names in the skeleton (works even if skeleton uses cloned Bone instances).
 */
function parentIdx(skeleton: THREE.Skeleton, i: number): number {
  const parentName = skeleton.bones[i]?.parent?.name;
  if (!parentName) return -1;
  return skeleton.bones.findIndex((b) => b.name === parentName);
}

function retargetMixamoClip(
  srcClip: THREE.AnimationClip,
  srcSkeleton: THREE.Skeleton,
  trgSkeleton: THREE.Skeleton,
  boneNameMap: Record<string, string>
): THREE.AnimationClip {
  // Pre-compute one (L, R, trgName) correction tuple per mapped src bone.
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

    // R = inv(bindSrcWorld) * bindTrgWorld
    const R = bindSrc.clone().invert().multiply(bindTrg);
    // L = inv(bindTrgWorldParent) * bindSrcWorldParent
    const L = bindTrgPar.clone().invert().multiply(bindSrcPar);

    corrections.set(si, { left: L, right: R, trgName });
  }

  // Diagnostic: dump first few track names and first few src bone names
  console.log(
    `[retarget] ${corrections.size} bone pairs, ${srcClip.tracks.length} src tracks` +
    `\n  sample tracks: ${srcClip.tracks.slice(0, 3).map(t => t.name).join(" | ")}` +
    `\n  sample srcBones: ${srcSkeleton.bones.slice(0, 3).map(b => b.name).join(" | ")}` +
    `\n  sample trgBones: ${trgSkeleton.bones.slice(0, 3).map(b => b.name).join(" | ")}`
  );

  // Extract the bare bone name from a track name, handling optional
  // hierarchy prefixes that FBXLoader adds in some exports:
  //   "mixamorigHips.quaternion"          → "mixamorigHips"
  //   "Armature|mixamorigHips.quaternion" → "mixamorigHips"
  function trackBoneName(name: string): string {
    const lastDot  = name.lastIndexOf(".");
    const withoutProp = lastDot >= 0 ? name.slice(0, lastDot) : name;
    const pipeIdx  = withoutProp.lastIndexOf("|");
    return pipeIdx >= 0 ? withoutProp.slice(pipeIdx + 1) : withoutProp;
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

    // ── Root bone position track (hip bob / root-motion) ─────────────────
    // Only retarget the hips position; all other position tracks are skipped
    // (non-root Bip001 bones don't need position-driven motion from Mixamo).
    if (track.name.endsWith(".position")) {
      const si = boneIdx(srcSkeleton, srcBoneName);
      // Only process if this is the Mixamo root (bones[0] of src skeleton)
      if (si !== 0) continue;
      const corr = corrections.get(si);
      if (!corr) continue;

      // Scale root position from src bind-pose height to trg bind-pose height
      const srcRootBindPos = new THREE.Vector3();
      srcSkeleton.boneInverses[si].clone().invert().decompose(
        srcRootBindPos, new THREE.Quaternion(), new THREE.Vector3()
      );
      const trgRootIdx = boneIdx(trgSkeleton, corr.trgName);
      const trgRootBindPos = new THREE.Vector3();
      if (trgRootIdx >= 0) {
        trgSkeleton.boneInverses[trgRootIdx].clone().invert().decompose(
          trgRootBindPos, new THREE.Quaternion(), new THREE.Vector3()
        );
      }
      const scaleY = srcRootBindPos.y !== 0 ? trgRootBindPos.y / srcRootBindPos.y : 1;

      const sv = track.values;
      const tv = new Float32Array(sv.length);
      const v = new THREE.Vector3();
      for (let i = 0; i < sv.length; i += 3) {
        v.set(sv[i], sv[i + 1], sv[i + 2]);
        tv[i] = v.x * scaleY;
        tv[i + 1] = v.y * scaleY;
        tv[i + 2] = v.z * scaleY;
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
          /^mixamorig/i.test(t.name)
        );
        console.log(
          `[AnimLoader] "${anim.name}" — ${sourceClip.tracks.length} tracks, ` +
          `${sourceClip.duration.toFixed(2)}s, type=${isMixamo ? "Mixamo" : "Native"}`
        );

        let finalClip: THREE.AnimationClip;

        if (isMixamo) {
          const srcSkeleton = extractSrcSkeleton(fbx);
          if (!srcSkeleton) {
            setLoadError(`No skeleton in Mixamo FBX: ${anim.name}`);
            return;
          }

          console.log(
            `[AnimLoader] src bones: ${srcSkeleton.bones.length}` +
            ` (root="${srcSkeleton.bones[0]?.name}")`,
            `trg bones: ${skeleton.bones.length}` +
            ` (bones[0]="${skeleton.bones[0]?.name}")`
          );

          finalClip = retargetMixamoClip(
            sourceClip,
            srcSkeleton,
            skeleton,
            MIXAMO_TO_BIP001
          );

          if (finalClip.tracks.length === 0) {
            setLoadError(
              `Retargeting produced 0 tracks for "${anim.name}" — ` +
              `check MIXAMO_TO_BIP001 map vs actual bone names`
            );
            return;
          }
        } else {
          // Native Bip001: AnimationMixer binds by bone name automatically
          finalClip = sourceClip;
          console.log(
            `[AnimLoader] Native Bip001 — ${finalClip.tracks.length} tracks`
          );
        }

        const maxKeys = finalClip.tracks.reduce(
          (m, t) => Math.max(m, t.times.length), 0
        );
        setAnimFrameCount(
          maxKeys > 1 ? maxKeys : Math.round(finalClip.duration * 30)
        );

        const { animOverdrive } = useCharacterStore.getState();
        const action = mixer.clipAction(finalClip);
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
