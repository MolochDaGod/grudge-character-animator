import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

// ─────────────────────────────────────────────────────────────────────────────
// Mixamo → Bip001 bone-name map
//
// FBXLoader strips the colon from Mixamo names:  mixamorig:Hips → mixamorigHips
// FBXLoader converts spaces to underscores in Bip001 names: Bip001 Pelvis → Bip001_Pelvis
//
// Both Mixamo and Bip001 are standard T-pose rigs with the same local-axis
// conventions, so a direct rename of the track bone names (no quaternion
// correction math) is sufficient to retarget animations correctly.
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
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Extract the bone name from a track name, stripping any Armature-hierarchy
 * prefix and the trailing property suffix.
 *   "mixamorigHips.quaternion"          → "mixamorigHips"
 *   "Armature|mixamorigHips.quaternion" → "mixamorigHips"
 */
function trackBoneName(name: string): string {
  const lastDot = name.lastIndexOf(".");
  const withoutProp = lastDot >= 0 ? name.slice(0, lastDot) : name;
  const pipeIdx = withoutProp.lastIndexOf("|");
  return pipeIdx >= 0 ? withoutProp.slice(pipeIdx + 1) : withoutProp;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pure rename retargeter
//
// Both Mixamo and the target Bip001 skeleton share the same T-pose axis
// conventions (Y-up, arms horizontal, same local-coordinate frame per bone).
// No quaternion correction is needed — renaming the track targets is enough.
//
// Only bones present in MIXAMO_TO_BIP001 are kept; unmapped tracks (finger
// tips, eye bones, Spine1, Spine2 which have no Bip001 equivalent) are
// silently dropped.
// ─────────────────────────────────────────────────────────────────────────────
function remapMixamoClip(
  srcClip: THREE.AnimationClip,
  boneNameMap: Record<string, string>,
): THREE.AnimationClip {
  const trgTracks: THREE.KeyframeTrack[] = [];

  for (const track of srcClip.tracks) {
    const srcBone = trackBoneName(track.name);
    const trgBone = boneNameMap[srcBone];
    if (!trgBone) continue; // unmapped bone — skip

    const prop = track.name.slice(track.name.lastIndexOf(".") + 1); // quaternion | position | scale

    // Copy values verbatim — only the bone name in the track name changes.
    if (prop === "quaternion") {
      trgTracks.push(
        new THREE.QuaternionKeyframeTrack(
          `${trgBone}.quaternion`,
          Array.from(track.times),
          Array.from(track.values),
        ),
      );
    } else if (prop === "position") {
      trgTracks.push(
        new THREE.VectorKeyframeTrack(
          `${trgBone}.position`,
          Array.from(track.times),
          Array.from(track.values),
        ),
      );
    } else if (prop === "scale") {
      trgTracks.push(
        new THREE.VectorKeyframeTrack(
          `${trgBone}.scale`,
          Array.from(track.times),
          Array.from(track.values),
        ),
      );
    }
  }

  console.log(
    `[retarget] "${srcClip.name}" ${srcClip.tracks.length} src → ${trgTracks.length} renamed tracks`,
  );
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

        // Detect Mixamo clips by checking if any track targets a mixamorig bone
        const isMixamo = sourceClip.tracks.some((t) =>
          /^mixamorig/i.test(trackBoneName(t.name))
        );

        console.log(
          `[AnimLoader] "${anim.name}" — ${sourceClip.tracks.length} tracks, ` +
          `${sourceClip.duration.toFixed(2)}s, type=${isMixamo ? "Mixamo" : "Native"}`,
        );

        const finalClip = isMixamo
          ? remapMixamoClip(sourceClip, MIXAMO_TO_BIP001)
          : sourceClip; // native Bip001 clip — no processing needed

        if (isMixamo && finalClip.tracks.length === 0) {
          setLoadError(
            `Remapping produced 0 tracks for "${anim.name}" — ` +
            `check MIXAMO_TO_BIP001 bone name map`,
          );
          return;
        }

        const maxKeys = finalClip.tracks.reduce(
          (m, t) => Math.max(m, t.times.length),
          0,
        );
        setAnimFrameCount(
          maxKeys > 1 ? maxKeys : Math.round(finalClip.duration * 30),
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
          `[AnimLoader] ✓ Playing "${anim.name}" timeScale=${action.timeScale.toFixed(2)}`,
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
      },
    );

    return () => {
      cancelledRef.current = true;
    };
    // animOverdrive intentionally NOT in deps — handled in Scene.tsx
  }, [mixer, skeleton, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta]);

  return null;
}
