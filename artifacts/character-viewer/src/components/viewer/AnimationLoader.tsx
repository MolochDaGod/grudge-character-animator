import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

// Mixamo bone name (after stripping "mixamorig:" prefix) → Bip001 bone name
const MIXAMO_TO_BIP001: Record<string, string> = {
  Hips:          "Bip001 Pelvis",
  Spine:         "Bip001 Spine",
  Spine1:        "Bip001 Spine1",
  Spine2:        "Bip001 Spine2",
  Neck:          "Bip001 Neck",
  Head:          "Bip001 Head",
  LeftShoulder:  "Bip001 L Clavicle",
  LeftArm:       "Bip001 L UpperArm",
  LeftForeArm:   "Bip001 L Forearm",
  LeftHand:      "Bip001 L Hand",
  RightShoulder: "Bip001 R Clavicle",
  RightArm:      "Bip001 R UpperArm",
  RightForeArm:  "Bip001 R Forearm",
  RightHand:     "Bip001 R Hand",
  LeftUpLeg:     "Bip001 L Thigh",
  LeftLeg:       "Bip001 L Calf",
  LeftFoot:      "Bip001 L Foot",
  LeftToeBase:   "Bip001 L Toe0",
  RightUpLeg:    "Bip001 R Thigh",
  RightLeg:      "Bip001 R Calf",
  RightFoot:     "Bip001 R Foot",
  RightToeBase:  "Bip001 R Toe0",
};

function retargetAnimation(
  sourceClip: THREE.AnimationClip,
  targetBoneNames: Set<string>
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.indexOf(".");
    const rawBone = dotIdx !== -1 ? track.name.substring(0, dotIdx) : track.name;
    const suffix  = dotIdx !== -1 ? track.name.substring(dotIdx) : "";

    // Skip position tracks — prevents "bone flying" when applying Mixamo root motion
    // to a different skeleton. Only rotation (quaternion) data is retargeted.
    if (suffix === ".position" || suffix === ".scale") continue;

    // Strip Mixamo / Armature prefixes
    const cleanName = rawBone
      .replace(/^mixamorig:/i, "")
      .replace(/^Armature\|/i, "");

    let targetBone: string | null = null;

    // 1. Explicit Mixamo → Bip001 map
    if (MIXAMO_TO_BIP001[cleanName] && targetBoneNames.has(MIXAMO_TO_BIP001[cleanName])) {
      targetBone = MIXAMO_TO_BIP001[cleanName];
    }
    // 2. Exact match
    else if (targetBoneNames.has(rawBone)) {
      targetBone = rawBone;
    } else if (targetBoneNames.has(cleanName)) {
      targetBone = cleanName;
    }
    // 3. Fuzzy fallback (case-insensitive substring)
    else {
      const lowerClean = cleanName.toLowerCase();
      for (const tb of targetBoneNames) {
        const lowerTb = tb.toLowerCase().replace(/^bip001\s*/i, "");
        if (lowerTb === lowerClean || lowerTb.includes(lowerClean) || lowerClean.includes(lowerTb)) {
          targetBone = tb;
          break;
        }
      }
    }

    if (targetBone) {
      const newTrack = track.clone();
      (newTrack as THREE.KeyframeTrack & { name: string }).name = targetBone + suffix;
      tracks.push(newTrack);
    }
  }

  return new THREE.AnimationClip(sourceClip.name, sourceClip.duration, tracks);
}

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
  const { setLoadError, setAnimFrameCount, animOverdrive, setClipMeta } = useCharacterStore();
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!mixer || !skeleton) return;

    cancelledRef.current = false;
    const loader = new FBXLoader();
    const targetBoneNames = new Set(skeleton.bones.map((b) => b.name));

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

        const retargeted = retargetAnimation(sourceClip, targetBoneNames);

        // Detect frame count from densest keyframe track
        const maxKeys = retargeted.tracks.reduce((m, t) => Math.max(m, t.times.length), 0);
        setAnimFrameCount(maxKeys > 1 ? maxKeys : Math.round(retargeted.duration * 30));

        const action = mixer.clipAction(retargeted);

        action.setLoop(
          anim.loop !== false ? THREE.LoopRepeat : THREE.LoopOnce,
          anim.loop !== false ? Infinity : 1
        );
        action.clampWhenFinished = anim.loop === false;
        action.timeScale = speed * (animOverdrive / 50);

        if (currentActionRef.current && currentActionRef.current !== action) {
          currentActionRef.current.fadeOut(0.25);
          action.reset().fadeIn(0.25).play();
        } else {
          action.reset().play();
        }

        currentActionRef.current = action;
        setLoadError(null);
      },
      undefined,
      (err) => {
        if (!cancelledRef.current) {
          setLoadError(`Failed to load: ${anim.name}`);
          console.error("Anim load error:", err);
        }
      }
    );

    return () => { cancelledRef.current = true; };
  }, [mixer, skeleton, anim, speed, animOverdrive, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta]);

  return null;
}
