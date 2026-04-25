import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

function retargetAnimation(
  sourceClip: THREE.AnimationClip,
  targetBoneNames: Set<string>
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.indexOf(".");
    const boneName = dotIdx !== -1 ? track.name.substring(0, dotIdx) : track.name;
    const suffix = dotIdx !== -1 ? track.name.substring(dotIdx) : "";
    const cleanName = boneName
      .replace(/^mixamorig:/i, "")
      .replace(/^Armature\|/i, "");

    let matchedBone: string | null = null;

    if (targetBoneNames.has(boneName)) {
      matchedBone = boneName;
    } else if (targetBoneNames.has(cleanName)) {
      matchedBone = cleanName;
    } else {
      const lowerClean = cleanName.toLowerCase();
      for (const tb of targetBoneNames) {
        const lowerTb = tb.replace(/^mixamorig:/i, "").toLowerCase();
        if (lowerTb === lowerClean) {
          matchedBone = tb;
          break;
        }
      }
    }

    if (!matchedBone) {
      const lowerClean = cleanName.toLowerCase();
      for (const tb of targetBoneNames) {
        const lowerTb = tb.replace(/^mixamorig:/i, "").toLowerCase();
        if (lowerTb.includes(lowerClean) || lowerClean.includes(lowerTb)) {
          matchedBone = tb;
          break;
        }
      }
    }

    if (matchedBone) {
      const newTrack = track.clone();
      (newTrack as unknown as { name: string }).name = matchedBone + suffix;
      tracks.push(newTrack);
    }
  }

  return new THREE.AnimationClip(sourceClip.name, sourceClip.duration, tracks);
}

interface AnimationLoaderProps {
  mixer: THREE.AnimationMixer;
  skeleton: THREE.Skeleton;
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
  const { setLoadError } = useCharacterStore();
  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;
    const loader = new FBXLoader();
    const targetBoneNames = new Set(skeleton.bones.map((b) => b.name));

    loader.load(
      anim.file,
      (fbx) => {
        if (cancelledRef.current) return;

        const sourceClip = fbx.animations[0];
        if (!sourceClip) {
          console.warn(`No animation found in: ${anim.file}`);
          setLoadError(`No animation data in: ${anim.name}`);
          return;
        }

        const retargeted = retargetAnimation(sourceClip, targetBoneNames);
        const action = mixer.clipAction(retargeted);

        action.setLoop(
          anim.loop !== false ? THREE.LoopRepeat : THREE.LoopOnce,
          anim.loop !== false ? Infinity : 1
        );
        action.clampWhenFinished = anim.loop === false;
        action.timeScale = speed;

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
          const msg = err instanceof ErrorEvent ? err.message : String(err);
          setLoadError(`Failed to load: ${anim.name} — ${msg}`);
          console.error("Anim load error:", anim.file, err);
        }
      }
    );

    return () => {
      cancelledRef.current = true;
    };
  }, [mixer, skeleton, anim, speed, currentActionRef, setLoadError]);

  return null;
}
