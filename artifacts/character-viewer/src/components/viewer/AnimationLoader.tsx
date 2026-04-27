import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

// ─────────────────────────────────────────────────────────────────────────────
// Mixamo → Bip001 bone name table
//
// FBXLoader converts spaces to underscores in all node names, so the Bip001
// skeleton from the character FBX has names like "Bip001_Pelvis", not
// "Bip001 Pelvis".
//
// Mixamo animation tracks can be exported either with the "mixamorig:" prefix
// (Maya-style) OR without the colon separator ("mixamorigHips").  Both forms
// are stripped below.
//
// This skeleton only has ONE spine bone (Bip001_Spine). Mixamo Spine1/Spine2
// are both directed to it; deduplication keeps the first match.
// ─────────────────────────────────────────────────────────────────────────────
const MIXAMO_TO_BIP001: Record<string, string> = {
  Hips:          "Bip001_Pelvis",
  Spine:         "Bip001_Spine",
  Spine1:        "Bip001_Spine",   // no Spine1 in single-spine Bip001 rig
  Spine2:        "Bip001_Spine",   // same
  Neck:          "Bip001_Neck",
  Head:          "Bip001_Head",
  LeftShoulder:  "Bip001_L_Clavicle",
  LeftArm:       "Bip001_L_UpperArm",
  LeftForeArm:   "Bip001_L_Forearm",
  LeftHand:      "Bip001_L_Hand",
  RightShoulder: "Bip001_R_Clavicle",
  RightArm:      "Bip001_R_UpperArm",
  RightForeArm:  "Bip001_R_Forearm",
  RightHand:     "Bip001_R_Hand",
  LeftUpLeg:     "Bip001_L_Thigh",
  LeftLeg:       "Bip001_L_Calf",
  LeftFoot:      "Bip001_L_Foot",
  LeftToeBase:   "Bip001_L_Toe0",
  RightUpLeg:    "Bip001_R_Thigh",
  RightLeg:      "Bip001_R_Calf",
  RightFoot:     "Bip001_R_Foot",
  RightToeBase:  "Bip001_R_Toe0",
};

// ─────────────────────────────────────────────────────────────────────────────
// retargetAnimation
//
// Renames every track in sourceClip so it targets the corresponding bone in
// targetBoneNames.  Duplicate target paths are de-duplicated (first writer
// wins, e.g. Spine takes priority over Spine1/Spine2).
//
// For Mixamo animations, position tracks are skipped on every bone EXCEPT the
// root (Hips → Bip001_Pelvis) which carries the vertical idle bounce.
// ─────────────────────────────────────────────────────────────────────────────
function retargetAnimation(
  sourceClip: THREE.AnimationClip,
  targetBoneNames: Set<string>
): THREE.AnimationClip {
  const tracks: THREE.KeyframeTrack[] = [];
  const usedPaths = new Set<string>(); // de-duplicate

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.indexOf(".");
    const rawBone = dotIdx !== -1 ? track.name.substring(0, dotIdx) : track.name;
    const suffix  = dotIdx !== -1 ? track.name.substring(dotIdx) : "";

    // Strip Mixamo prefix (with OR without colon: "mixamorig:" or "mixamorig")
    // Also strip Armature pipe prefix common in some Blender exports.
    const cleanName = rawBone
      .replace(/^mixamorig:?/i, "")   // ← colon is optional
      .replace(/^Armature\|/i, "");

    // Determine target bone name ─────────────────────────────────────────────
    let targetBone: string | null = null;

    // 1. Explicit Mixamo → Bip001 lookup
    const mapped = MIXAMO_TO_BIP001[cleanName];
    if (mapped && targetBoneNames.has(mapped)) {
      targetBone = mapped;
    }
    // 2. Exact match (native Bip001 animation, already named correctly)
    else if (targetBoneNames.has(rawBone)) {
      targetBone = rawBone;
    }
    else if (targetBoneNames.has(cleanName)) {
      targetBone = cleanName;
    }
    // 3. Underscore / space normalisation (handles "Bip001 Spine" ↔ "Bip001_Spine")
    else {
      const normClean = cleanName.replace(/_/g, " ").toLowerCase();
      for (const tb of targetBoneNames) {
        if (tb.replace(/_/g, " ").toLowerCase() === normClean) {
          targetBone = tb;
          break;
        }
      }
    }
    // 4. Fuzzy substring fallback
    if (!targetBone) {
      const lowerClean = cleanName.toLowerCase();
      for (const tb of targetBoneNames) {
        const lowerTb = tb.toLowerCase().replace(/^bip001_?/i, "");
        if (
          lowerTb === lowerClean ||
          (lowerTb.length > 2 && lowerClean.includes(lowerTb)) ||
          (lowerClean.length > 2 && lowerTb.includes(lowerClean))
        ) {
          targetBone = tb;
          break;
        }
      }
    }

    if (!targetBone) continue;

    // Skip position tracks except for the root bone (Hips / Bip001_Pelvis)
    // to preserve the gentle vertical idle bounce without root-motion drift.
    const isRoot = targetBone === "Bip001_Pelvis" || targetBone === "Bip001";
    if (suffix === ".position" && !isRoot) continue;
    if (suffix === ".scale") continue;

    const path = targetBone + suffix;
    if (usedPaths.has(path)) continue; // de-duplicate (Spine1 / Spine2 → Spine)
    usedPaths.add(path);

    const newTrack = track.clone();
    (newTrack as THREE.KeyframeTrack & { name: string }).name = path;
    tracks.push(newTrack);
  }

  return new THREE.AnimationClip(sourceClip.name, sourceClip.duration, tracks);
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

        // ── DEBUG ──────────────────────────────────────────────────────────
        const boneList = [...targetBoneNames];
        console.log(
          `[AnimLoader] Skeleton bones (${boneList.length} total):`,
          boneList.slice(0, 12)
        );
        console.log(
          `[AnimLoader] Source clip "${sourceClip.name}" — ` +
          `${sourceClip.tracks.length} tracks, ${sourceClip.duration.toFixed(2)}s`
        );
        if (sourceClip.tracks[0]) {
          console.log(`[AnimLoader] First track: "${sourceClip.tracks[0].name}"`);
        }
        // ──────────────────────────────────────────────────────────────────

        const retargeted = retargetAnimation(sourceClip, targetBoneNames);

        console.log(
          `[AnimLoader] Retargeted: ${retargeted.tracks.length} / ${sourceClip.tracks.length} tracks matched`
        );
        if (retargeted.tracks.length > 0) {
          console.log(`[AnimLoader] Sample output track: "${retargeted.tracks[0].name}"`);
        } else {
          console.warn(`[AnimLoader] ⚠ ZERO tracks — skeleton may have unexpected bone names`);
        }

        if (retargeted.tracks.length === 0) {
          setLoadError(
            `Retarget failed (0 tracks): skeleton bones don't match "${anim.name}" — check console`
          );
          return;
        }

        // Frame-count estimate from densest keyframe track
        const maxKeys = retargeted.tracks.reduce(
          (m, t) => Math.max(m, t.times.length), 0
        );
        setAnimFrameCount(maxKeys > 1 ? maxKeys : Math.round(retargeted.duration * 30));

        // Read current overdrive without making it a reactive dependency
        const { animOverdrive } = useCharacterStore.getState();
        const action = mixer.clipAction(retargeted);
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
          `[AnimLoader] ✓ Action playing: "${anim.name}" ` +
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
    // animOverdrive intentionally omitted — timeScale updates are handled
    // separately in Scene.tsx so we don't reload the FBX on every slider move
  }, [mixer, skeleton, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta]);

  return null;
}
