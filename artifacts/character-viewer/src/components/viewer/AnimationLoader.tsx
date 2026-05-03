import { useEffect, useRef } from "react";
import * as THREE from "three";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

// ─────────────────────────────────────────────────────────────────────────────
// Bone-name map: TARGET (Bip001) → SOURCE (Mixamo)
//
// SkeletonUtils.retargetClip's options.names maps target bone names to source
// bone names. FBXLoader strips the colon from Mixamo names (mixamorig:Hips →
// mixamorigHips) and converts spaces to underscores in Bip001 names.
// ─────────────────────────────────────────────────────────────────────────────
const BIP001_TO_MIXAMO: Record<string, string> = {
  Bip001_Pelvis:    "mixamorigHips",
  Bip001_Spine:     "mixamorigSpine",
  Bip001_Neck:      "mixamorigNeck",
  Bip001_Head:      "mixamorigHead",
  Bip001_L_Clavicle:"mixamorigLeftShoulder",
  Bip001_L_UpperArm:"mixamorigLeftArm",
  Bip001_L_Forearm: "mixamorigLeftForeArm",
  Bip001_L_Hand:    "mixamorigLeftHand",
  Bip001_R_Clavicle:"mixamorigRightShoulder",
  Bip001_R_UpperArm:"mixamorigRightArm",
  Bip001_R_Forearm: "mixamorigRightForeArm",
  Bip001_R_Hand:    "mixamorigRightHand",
  Bip001_L_Thigh:   "mixamorigLeftUpLeg",
  Bip001_L_Calf:    "mixamorigLeftLeg",
  Bip001_L_Foot:    "mixamorigLeftFoot",
  Bip001_L_Toe0:    "mixamorigLeftToeBase",
  Bip001_R_Thigh:   "mixamorigRightUpLeg",
  Bip001_R_Calf:    "mixamorigRightLeg",
  Bip001_R_Foot:    "mixamorigRightFoot",
  Bip001_R_Toe0:    "mixamorigRightToeBase",
};

// ─────────────────────────────────────────────────────────────────────────────
// Mixamo reference model — loaded ONCE and cached as a full Object3D group.
//
// SkeletonUtils.retargetClip needs:
//   source  — an Object3D whose AnimationMixer can play the Mixamo clip.
//             The group's scene-graph contains the named bones, so
//             PropertyBinding can resolve "mixamorigHips.quaternion" etc.
//   source.skeleton — set to the SkinnedMesh skeleton so retargetClip can
//             iterate source bones.
// ─────────────────────────────────────────────────────────────────────────────
const MIXAMO_REF_URL = "/anims/mixamo_ref.fbx";

type MixamoRefGroup = THREE.Group & { skeleton: THREE.Skeleton };
let mixamoRefGroup: MixamoRefGroup | null = null;
let mixamoRefLoading = false;
const mixamoRefCallbacks: Array<(g: MixamoRefGroup | null) => void> = [];

function loadMixamoRef(
  onReady: (g: MixamoRefGroup | null) => void,
) {
  if (mixamoRefGroup) { onReady(mixamoRefGroup); return; }
  mixamoRefCallbacks.push(onReady);
  if (mixamoRefLoading) return;

  mixamoRefLoading = true;
  new FBXLoader().load(
    MIXAMO_REF_URL,
    (fbx) => {
      // Attach the largest-skeleton SkinnedMesh's skeleton to the group root
      // so retargetClip can call group.skeleton.bones
      let bestSkeleton: THREE.Skeleton | undefined;
      fbx.traverse((c) => {
        const sm = c as THREE.SkinnedMesh;
        if (sm.isSkinnedMesh && sm.skeleton) {
          if (!bestSkeleton || sm.skeleton.bones.length > bestSkeleton.bones.length) {
            bestSkeleton = sm.skeleton;
          }
        }
      });
      if (!bestSkeleton) {
        console.warn("[MixamoRef] No SkinnedMesh found in reference model");
        mixamoRefLoading = false;
        mixamoRefCallbacks.splice(0).forEach((cb) => cb(null));
        return;
      }
      const refGroup = fbx as THREE.Group & { skeleton: THREE.Skeleton };
      refGroup.skeleton = bestSkeleton;
      mixamoRefGroup = refGroup;
      console.log(
        `[MixamoRef] Loaded — ${bestSkeleton.bones.length} bones, root="${bestSkeleton.bones[0]?.name}"`,
      );
      mixamoRefLoading = false;
      mixamoRefCallbacks.splice(0).forEach((cb) => cb(mixamoRefGroup));
    },
    undefined,
    (err) => {
      console.error("[MixamoRef] Load failed:", err);
      mixamoRefLoading = false;
      mixamoRefCallbacks.splice(0).forEach((cb) => cb(null));
    },
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Track name → bone name helper
// ─────────────────────────────────────────────────────────────────────────────
function trackBoneName(name: string): string {
  const lastDot = name.lastIndexOf(".");
  const withoutProp = lastDot >= 0 ? name.slice(0, lastDot) : name;
  const pipeIdx = withoutProp.lastIndexOf("|");
  return pipeIdx >= 0 ? withoutProp.slice(pipeIdx + 1) : withoutProp;
}

// ─────────────────────────────────────────────────────────────────────────────

interface AnimationLoaderProps {
  mixer: THREE.AnimationMixer | null;
  skeleton: THREE.Skeleton | null;
  modelObj: THREE.Group | null;           // full character FBX group — needed as retarget target
  anim: AppAnimClip;
  speed: number;
  currentActionRef: React.MutableRefObject<THREE.AnimationAction | null>;
}

export function AnimationLoader({
  mixer,
  skeleton,
  modelObj,
  anim,
  speed,
  currentActionRef,
}: AnimationLoaderProps) {
  const { setLoadError, setAnimFrameCount, setClipMeta } = useCharacterStore();
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!mixer || !skeleton || !modelObj) return;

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
          /^mixamorig/i.test(trackBoneName(t.name)),
        );

        console.log(
          `[AnimLoader] "${anim.name}" — ${sourceClip.tracks.length} tracks, ` +
          `${sourceClip.duration.toFixed(2)}s, type=${isMixamo ? "Mixamo" : "Native"}`,
        );

        if (isMixamo) {
          loadMixamoRef((refGroup) => {
            if (cancelledRef.current) return;
            if (!refGroup) {
              setLoadError(`Missing Mixamo reference for: ${anim.name}`);
              return;
            }

            // Find the body SkinnedMesh (most bones) to get the skeleton.
            let targetMesh: THREE.SkinnedMesh | null = null;
            modelObj.traverse((c) => {
              const sm = c as THREE.SkinnedMesh;
              if (sm.isSkinnedMesh && sm.skeleton) {
                if (!targetMesh || sm.skeleton.bones.length > targetMesh.skeleton.bones.length) {
                  targetMesh = sm;
                }
              }
            });

            if (!targetMesh) {
              setLoadError(`No SkinnedMesh in character model for: ${anim.name}`);
              return;
            }

            // retargetClip needs the ROOT GROUP (not the SkinnedMesh) as target so that
            // its preserveBoneMatrix block can call:
            //   target.matrixWorld.identity()
            //   target.children[i].updateMatrixWorld(true)   ← walks the FULL bone tree
            // This puts both source (refGroup, no scene parent) and target bones in the
            // same coordinate system. If we passed targetMesh instead, the bones are
            // children of the Armature node (a sibling of targetMesh), so the matrix
            // reset never reaches them and rotations get corrupted.
            //
            // We temporarily attach `.skeleton` to modelObj so retargetClip can call
            // getBones(target.skeleton) to iterate Bip001 bones.
            (modelObj as THREE.Group & { skeleton: THREE.Skeleton }).skeleton =
              (targetMesh as THREE.SkinnedMesh).skeleton;

            console.log(
              `[retarget] target bones: ${(targetMesh as THREE.SkinnedMesh).skeleton.bones.length}`,
              `| source bones: ${refGroup.skeleton.bones.length}`,
            );

            // SkeletonUtils.retargetClip:
            //   - Plays sourceClip on refGroup frame by frame
            //   - For each frame: sets modelObj.matrixWorld = identity, updates full
            //     bone tree, calls retarget() which copies world-space rotations from
            //     Mixamo bones → Bip001 bones, records local quaternions as keyframes
            //   - Returns a new AnimationClip with Bip001_*.quaternion tracks
            const retargeted = SkeletonUtils.retargetClip(
              modelObj as THREE.Group & { skeleton: THREE.Skeleton },
              refGroup,
              sourceClip,
              { names: BIP001_TO_MIXAMO, hip: "Bip001_Pelvis" },
            );

            // Clean up the temporary skeleton attachment
            delete (modelObj as THREE.Group & { skeleton?: THREE.Skeleton }).skeleton;

            // Restore bind pose on the character — retargetClip leaves bones in the
            // last-frame pose as a side-effect; the mixer will override immediately
            // but this prevents a single-frame visual glitch.
            (targetMesh as THREE.SkinnedMesh).skeleton.pose();

            // retargetClip emits ".bones[BoneName].quaternion" paths, which only
            // resolve when the mixer root is a SkinnedMesh. Our mixer root is
            // the FBX Group, so bones are addressed by scene-graph object name.
            // Strip the .bones[...] wrapper → "BoneName.quaternion".
            retargeted.tracks.forEach((track) => {
              track.name = track.name.replace(/^\.bones\[(.+?)\]\./, "$1.");
            });

            console.log(
              `[retarget] → ${retargeted.tracks.length} tracks, ` +
              `${retargeted.duration.toFixed(2)}s, ` +
              `e.g. "${retargeted.tracks[0]?.name}"`,
            );

            if (retargeted.tracks.length === 0) {
              setLoadError(`Retargeting produced 0 tracks for: ${anim.name}`);
              return;
            }

            playClip(retargeted);
          });
        } else {
          // Native Bip001 clip — no processing needed
          playClip(sourceClip);
        }

        function playClip(clip: THREE.AnimationClip) {
          if (cancelledRef.current) return;

          const maxKeys = clip.tracks.reduce(
            (m, t) => Math.max(m, t.times.length), 0,
          );
          setAnimFrameCount(
            maxKeys > 1 ? maxKeys : Math.round(clip.duration * 30),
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
            `[AnimLoader] ✓ Playing "${anim.name}" timeScale=${action.timeScale.toFixed(2)}`,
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
      },
    );

    return () => { cancelledRef.current = true; };
    // animOverdrive intentionally NOT in deps — handled in Scene.tsx
  }, [mixer, skeleton, modelObj, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta]);

  return null;
}
