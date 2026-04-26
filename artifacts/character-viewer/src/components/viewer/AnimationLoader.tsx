import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

// ── Mixamo → 3ds Max Bip001 bone name map ─────────────────────────────────────
// Mixamo animations use 'mixamorig:' prefixed names; the character uses Bip001.
// This table is the authoritative mapping for all body bones.
const MIXAMO_TO_BIP001: Record<string, string> = {
  Hips:            "Bip001 Pelvis",
  Hipsb:           "Bip001",
  Hipsd:           "Bip001 Pelvis",   // alternate Mixamo sub-hip bone
  Spine:           "Bip001 Spine",
  Spine1:          "Bip001 Spine1",
  Spine2:          "Bip001 Spine2",
  Neck:            "Bip001 Neck",
  Neck1:           "Bip001 Neck1",
  Head:            "Bip001 Head",
  HeadTop_End:     "Bip001 HeadNub",
  LeftShoulder:    "Bip001 L Clavicle",
  LeftArm:         "Bip001 L UpperArm",
  LeftForeArm:     "Bip001 L Forearm",
  LeftHand:        "Bip001 L Hand",
  RightShoulder:   "Bip001 R Clavicle",
  RightArm:        "Bip001 R UpperArm",
  RightForeArm:    "Bip001 R Forearm",
  RightHand:       "Bip001 R Hand",
  LeftUpLeg:       "Bip001 L Thigh",
  LeftLeg:         "Bip001 L Calf",
  LeftFoot:        "Bip001 L Foot",
  LeftToeBase:     "Bip001 L Toe0",
  LeftToe_End:     "Bip001 L Toe0Nub",
  RightUpLeg:      "Bip001 R Thigh",
  RightLeg:        "Bip001 R Calf",
  RightFoot:       "Bip001 R Foot",
  RightToeBase:    "Bip001 R Toe0",
  RightToe_End:    "Bip001 R Toe0Nub",
};

// ── Retarget animation clip ────────────────────────────────────────────────────
// Strategy: rotation-only retargeting.
//   - Keep .quaternion tracks only — rotations are rig-scale-independent.
//   - Skip .position tracks — Mixamo hip positions are in Mixamo world units,
//     incompatible with Bip001 rest-pose positions without full IK solving.
//   - Bone name resolution: exact → Mixamo→Bip001 table → direct strip.
function retargetAnimation(
  sourceClip: THREE.AnimationClip,
  targetBoneNames: Set<string>
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  let matched = 0;
  let skipped = 0;

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.lastIndexOf(".");
    if (dotIdx === -1) continue;

    const rawBoneName = track.name.substring(0, dotIdx);
    const property    = track.name.substring(dotIdx); // e.g. ".quaternion"

    // Rotation-only: skip position and scale tracks to avoid unit/rig mismatches
    if (!property.includes("quaternion") && !property.includes("rotation")) {
      skipped++;
      continue;
    }

    // Strip vendor prefixes
    const cleanName = rawBoneName
      .replace(/^mixamorig:/i, "")
      .replace(/^Armature\|/i, "");

    // Resolve the target bone: direct → table lookup → identity
    let targetBone: string | null = null;

    if (targetBoneNames.has(rawBoneName)) {
      targetBone = rawBoneName;
    } else if (targetBoneNames.has(cleanName)) {
      targetBone = cleanName;
    } else {
      const mapped = MIXAMO_TO_BIP001[cleanName];
      if (mapped && targetBoneNames.has(mapped)) {
        targetBone = mapped;
      }
    }

    if (targetBone) {
      const newTrack = track.clone();
      (newTrack as unknown as { name: string }).name = targetBone + property;
      tracks.push(newTrack);
      matched++;
    }
  }

  console.log(`[AnimationLoader] "${sourceClip.name}": ${matched} tracks retargeted, ${skipped} position/scale tracks skipped`);
  return new THREE.AnimationClip(sourceClip.name, sourceClip.duration, tracks);
}

// ── Component ──────────────────────────────────────────────────────────────────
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

    console.log(`[AnimationLoader] Loading: ${anim.file}`);
    console.log(`[AnimationLoader] Target bones: ${[...targetBoneNames].slice(0, 5).join(", ")} ...`);

    loader.load(
      anim.file,
      (fbx) => {
        if (cancelledRef.current) return;

        const sourceClip = fbx.animations[0];
        if (!sourceClip) {
          console.warn(`[AnimationLoader] No animation in: ${anim.file}`);
          setLoadError(`No animation data in: ${anim.name}`);
          return;
        }

        const retargeted = retargetAnimation(sourceClip, targetBoneNames);

        if (retargeted.tracks.length === 0) {
          console.warn(`[AnimationLoader] 0 tracks retargeted for "${anim.name}" — check bone name mapping`);
        }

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
          console.error("[AnimationLoader] Error:", anim.file, err);
        }
      }
    );

    return () => { cancelledRef.current = true; };
  }, [mixer, skeleton, anim, speed, currentActionRef, setLoadError]);

  return null;
}
