import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { AnimationRetargeting } from "../../utils/retargeting.js";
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
// tracks for the same target path, which Three.js handles unpredictably.
// Spine (the lowest) is mapped; the upper-chest contribution is lost.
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
//
// Traverses a loaded FBX group and returns a THREE.Skeleton suitable for
// AnimationRetargeting.  Mixamo animation-only exports have no SkinnedMesh, so
// we collect raw Bone objects and build the skeleton manually.
// ─────────────────────────────────────────────────────────────────────────────
function extractSrcSkeleton(fbx: THREE.Group): THREE.Skeleton | null {
  // Prefer an existing skeleton on a SkinnedMesh (when the FBX includes the mesh)
  let found: THREE.Skeleton | null = null;
  fbx.traverse((obj) => {
    if (!found && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      found = (obj as THREE.SkinnedMesh).skeleton;
    }
  });
  if (found) return found;

  // Animation-only FBX: collect all Bone nodes
  const bones: THREE.Bone[] = [];
  fbx.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) bones.push(obj as THREE.Bone);
  });
  if (bones.length === 0) return null;

  // Ensure the root bone (no Bone parent) is first — AnimationRetargeting
  // assumes bones[0] is the root (Hips).
  bones.sort((a, b) => {
    const aRoot = !(a.parent as THREE.Bone | null)?.isBone ? -1 : 1;
    const bRoot = !(b.parent as THREE.Bone | null)?.isBone ? -1 : 1;
    return aRoot - bRoot;
  });

  // Update world matrices from the root down so boneInverses are correct
  bones[0].updateWorldMatrix(false, true);
  return new THREE.Skeleton(bones);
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

        // ── Determine whether this is a Mixamo animation ─────────────────
        const isMixamo = sourceClip.tracks.some((t) =>
          /^mixamorig/i.test(t.name)
        );
        console.log(
          `[AnimLoader] "${anim.name}" — ${sourceClip.tracks.length} tracks, ` +
          `${sourceClip.duration.toFixed(2)}s, type=${isMixamo ? "Mixamo" : "Native"}`
        );

        let finalClip: THREE.AnimationClip;

        if (isMixamo) {
          // ── Mixamo: proper skeleton-level retargeting ───────────────────
          const srcSkeleton = extractSrcSkeleton(fbx);
          if (!srcSkeleton) {
            setLoadError(`No skeleton in Mixamo FBX: ${anim.name}`);
            return;
          }

          console.log(
            `[AnimLoader] Mixamo src skeleton: ${srcSkeleton.bones.length} bones` +
            ` (root="${srcSkeleton.bones[0]?.name}")`
          );
          console.log(
            `[AnimLoader] Target skeleton: ${skeleton.bones.length} bones` +
            ` (root="${skeleton.bones[0]?.name}")`
          );

          const retargeter = new AnimationRetargeting(
            srcSkeleton,
            skeleton,
            {
              srcEmbedWorldTransforms: true,
              trgEmbedWorldTransforms: true,
              boneNameMap: MIXAMO_TO_BIP001,
            }
          );

          const mappedCount = Object.keys(retargeter.boneMap.nameMap).length;
          console.log(
            `[AnimLoader] Bone map: ${mappedCount} pairs →`,
            retargeter.boneMap.nameMap
          );

          finalClip = retargeter.retargetAnimation(sourceClip);
          console.log(
            `[AnimLoader] Retargeted tracks: ${finalClip.tracks.length}, ` +
            `duration=${finalClip.duration.toFixed(2)}s`
          );

          if (finalClip.tracks.length === 0) {
            setLoadError(
              `AnimationRetargeting produced 0 tracks for "${anim.name}" — ` +
              `check bone map and skeleton bone names in console`
            );
            return;
          }
        } else {
          // ── Native Bip001: use clip directly ───────────────────────────
          // Three.js AnimationMixer binds tracks to objects by name. Since the
          // character's skeleton bones are already named "Bip001_Pelvis" etc.
          // and the native animation tracks share those names, no retargeting
          // is needed — the mixer resolves them automatically.
          finalClip = sourceClip;
          console.log(
            `[AnimLoader] Native Bip001 clip — using directly (${finalClip.tracks.length} tracks)`
          );
        }

        // Frame-count estimate from densest keyframe track
        const maxKeys = finalClip.tracks.reduce(
          (m, t) => Math.max(m, t.times.length),
          0
        );
        setAnimFrameCount(
          maxKeys > 1 ? maxKeys : Math.round(finalClip.duration * 30)
        );

        // Read overdrive at action-creation time (not reactive dep)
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

    return () => {
      cancelledRef.current = true;
    };
    // animOverdrive intentionally NOT a dep — overdrive changes are handled
    // by Scene.tsx's separate effect so we don't re-download the FBX on
    // every slider move.
  }, [mixer, skeleton, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta]);

  return null;
}
