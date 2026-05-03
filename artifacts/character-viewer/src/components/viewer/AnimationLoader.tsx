import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";

// ─────────────────────────────────────────────────────────────────────────────
// Bone name mapping: TARGET (Bip001, underscore-sanitised by FBXLoader)
//                   → SOURCE (Mixamo, colon-stripped by FBXLoader)
// ─────────────────────────────────────────────────────────────────────────────
const BIP001_TO_MIXAMO: Record<string, string> = {
  Bip001_Pelvis:     "mixamorigHips",
  Bip001_Spine:      "mixamorigSpine",
  Bip001_Neck:       "mixamorigNeck",
  Bip001_Head:       "mixamorigHead",
  Bip001_L_Clavicle: "mixamorigLeftShoulder",
  Bip001_L_UpperArm: "mixamorigLeftArm",
  Bip001_L_Forearm:  "mixamorigLeftForeArm",
  Bip001_L_Hand:     "mixamorigLeftHand",
  Bip001_R_Clavicle: "mixamorigRightShoulder",
  Bip001_R_UpperArm: "mixamorigRightArm",
  Bip001_R_Forearm:  "mixamorigRightForeArm",
  Bip001_R_Hand:     "mixamorigRightHand",
  Bip001_L_Thigh:    "mixamorigLeftUpLeg",
  Bip001_L_Calf:     "mixamorigLeftLeg",
  Bip001_L_Foot:     "mixamorigLeftFoot",
  Bip001_L_Toe0:     "mixamorigLeftToeBase",
  Bip001_R_Thigh:    "mixamorigRightUpLeg",
  Bip001_R_Calf:     "mixamorigRightLeg",
  Bip001_R_Foot:     "mixamorigRightFoot",
  Bip001_R_Toe0:     "mixamorigRightToeBase",
};

// ─────────────────────────────────────────────────────────────────────────────
// Detect Mixamo-format clips
// ─────────────────────────────────────────────────────────────────────────────
function isMixamoClip(clip: THREE.AnimationClip): boolean {
  return clip.tracks.some((t) => {
    const dot = t.name.lastIndexOf(".");
    const bone = (dot >= 0 ? t.name.slice(0, dot) : t.name).replace(/.*\|/, "");
    return /^mixamorig/i.test(bone);
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Build a Skeleton from an FBX Group (handles both "with skin" and "without skin"
// Mixamo exports).
// ─────────────────────────────────────────────────────────────────────────────
function buildSkeletonFromGroup(group: THREE.Group): THREE.Skeleton | null {
  let best: THREE.Skeleton | null = null;
  group.traverse((c) => {
    const sm = c as THREE.SkinnedMesh;
    if (sm.isSkinnedMesh && sm.skeleton) {
      if (!best || sm.skeleton.bones.length > best.bones.length) best = sm.skeleton;
    }
  });
  if (best) return best;

  const bones: THREE.Bone[] = [];
  group.traverse((c) => { if ((c as THREE.Bone).isBone) bones.push(c as THREE.Bone); });
  if (bones.length === 0) return null;

  group.updateMatrixWorld(true);
  return new THREE.Skeleton(bones);
}

// ─────────────────────────────────────────────────────────────────────────────
// Delta-based Mixamo→Bip001 pre-bake
//
// Unlike SkeletonUtils.retargetClip (which copies ABSOLUTE world rotations),
// this computes the DELTA rotation from the source bind pose, then applies
// that same delta to the target bind pose.  This correctly handles:
//   • Different bind-pose conventions (Biped "figure mode" vs Mixamo T-pose)
//   • FBX axis-conversion offsets applied to the root by FBXLoader
//
// Pre-requisites:
//   • fbxGroup  — the loaded Mixamo FBX group (not in R3F scene)
//   • sourceSkeleton — Skeleton built from fbxGroup
//   • targetSkeleton — character's Skeleton (must be in bind pose before call)
//   • modelObj  — character root Group (must have correct matrixWorld; do NOT
//                 identity-reset it — we need the real Y-up world matrices)
// ─────────────────────────────────────────────────────────────────────────────
function deltaRetargetClip(
  fbxGroup:        THREE.Group,
  sourceSkeleton:  THREE.Skeleton,
  targetSkeleton:  THREE.Skeleton,
  modelObj:        THREE.Group,
  clip:            THREE.AnimationClip,
  names:           Record<string, string>,
): THREE.AnimationClip {

  // ── Build interpolants directly from clip tracks ───────────────────────────
  // We bypass AnimationMixer / PropertyBinding entirely for the source skeleton.
  // Instead, for each Mixamo bone we find its QuaternionKeyframeTrack, create
  // an interpolant, and evaluate it at each sample time.  This eliminates the
  // silent-failure mode where PropertyBinding can't find a bone by name.
  //
  // Track names after FBXLoader: "mixamorigHips.quaternion"
  // (FBXLoader.sanitizeNodeName strips the colon: "mixamorig:Hips" → "mixamorigHips")
  // createInterpolant() exists at runtime but isn't in the Three.js TS types;
  // cast through unknown to satisfy the compiler.
  type Interp = { evaluate(t: number): unknown; resultBuffer: Float32Array };
  const srcInterps = new Map<string, Interp>();
  for (const track of clip.tracks) {
    const dot = track.name.lastIndexOf(".");
    if (dot < 0) continue;
    const boneName = track.name.slice(0, dot);
    const prop     = track.name.slice(dot + 1);
    if (prop !== "quaternion") continue;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const interp = (track as any).createInterpolant() as Interp;
    srcInterps.set(boneName, interp);
  }

  // ── 1. Record source bind-pose world quaternions ───────────────────────────
  // Mixamo FBXes export in centimetre units. FBXLoader only applies the 0.01
  // (cm→m) scale correction when UnitScaleFactor=100. Many Mixamo exports have
  // UnitScaleFactor=1 so FBXLoader leaves the skeleton 100× too large.
  // Force 0.01 here unconditionally: if FBXLoader already applied it we are
  // setting the same value (no-op); if it didn't, we normalise to metres so
  // the source coordinate space matches the target Bip001 skeleton.
  fbxGroup.scale.setScalar(0.01);
  fbxGroup.updateMatrixWorld(true);
  const srcBindQ = new Map<string, THREE.Quaternion>();
  for (const bone of sourceSkeleton.bones) {
    srcBindQ.set(bone.name, bone.getWorldQuaternion(new THREE.Quaternion()));
  }

  // ── 2. Record target bind-pose world quaternions ───────────────────────────
  targetSkeleton.pose();
  modelObj.updateMatrixWorld(true);
  const tgtBindQ = new Map<string, THREE.Quaternion>();
  for (const bone of targetSkeleton.bones) {
    tgtBindQ.set(bone.name, bone.getWorldQuaternion(new THREE.Quaternion()));
  }

  // ── 3. Build bone pairs (depth-first / parent-before-child order) ──────────
  interface BonePair {
    src:     THREE.Bone;
    tgt:     THREE.Bone;
    srcBind: THREE.Quaternion;
    tgtBind: THREE.Quaternion;
    interp:  Interp;
  }

  const pairs: BonePair[] = [];
  for (const tgt of targetSkeleton.bones) {
    const srcName = names[tgt.name];
    if (!srcName) continue;
    const src    = sourceSkeleton.bones.find((b) => b.name === srcName);
    const interp = srcInterps.get(srcName);
    if (!src || !interp) continue;
    const srcBind = srcBindQ.get(srcName);
    const tgtBind = tgtBindQ.get(tgt.name);
    if (!srcBind || !tgtBind) continue;
    pairs.push({ src, tgt, srcBind, tgtBind, interp });
  }

  if (pairs.length === 0) {
    console.warn(
      "[retarget] no bone pairs found — check BIP001_TO_MIXAMO map\n" +
      "  src bones:", sourceSkeleton.bones.map(b => b.name).join(", ") + "\n" +
      "  src interps:", [...srcInterps.keys()].join(", "),
    );
    return new THREE.AnimationClip(clip.name, clip.duration, []);
  }

  // ── Sort pairs parent-before-child ────────────────────────────────────────
  // targetSkeleton.bones is NOT guaranteed to be in depth-first order; if a
  // child is processed before its parent, tgt.parent.matrixWorld will still be
  // the bind-pose value at that step, producing incorrect local quaternions.
  function boneAncestorDepth(b: THREE.Bone): number {
    let d = 0;
    let cur: THREE.Object3D | null = b.parent;
    while (cur) { if ((cur as THREE.Bone).isBone) d++; cur = cur.parent; }
    return d;
  }
  pairs.sort((a, b) => boneAncestorDepth(a.tgt) - boneAncestorDepth(b.tgt));

  // ── 4. Pre-bake frame by frame ─────────────────────────────────────────────
  const fps       = 30;
  const numFrames = Math.max(2, Math.round(clip.duration * fps));
  const frameDelta = clip.duration / (numFrames - 1);

  const trackTimes = new Float32Array(numFrames);
  const trackQuats: Float32Array[] = pairs.map(() => new Float32Array(numFrames * 4));

  const qSrc   = new THREE.Quaternion();
  const qSrcBI = new THREE.Quaternion();
  const qDelta = new THREE.Quaternion();
  const qTgtW  = new THREE.Quaternion();
  const qParI  = new THREE.Quaternion();

  for (let frame = 0; frame < numFrames; frame++) {
    const t = frame * frameDelta;

    // ── a. Apply animation to ALL source bones via interpolant, then propagate
    for (const { src, interp } of pairs) {
      interp.evaluate(t);
      const r = interp.resultBuffer as Float32Array;
      src.quaternion.set(r[0], r[1], r[2], r[3]);
    }
    // Propagate all source bone local quaternions → world matrices in one pass
    fbxGroup.updateMatrixWorld(true);

    // ── b. Compute retargeted local quaternion for each target bone
    for (let i = 0; i < pairs.length; i++) {
      const { src, tgt, srcBind, tgtBind } = pairs[i];

      // Current source world rotation at this frame
      src.getWorldQuaternion(qSrc);

      // Delta from source bind pose
      qSrcBI.copy(srcBind).invert();
      qDelta.multiplyQuaternions(qSrc, qSrcBI);

      // Apply same delta to target bind pose (world space)
      qTgtW.multiplyQuaternions(qDelta, tgtBind);

      // Convert world → local for target bone
      if (tgt.parent) {
        tgt.parent.getWorldQuaternion(qParI).invert();
        tgt.quaternion.multiplyQuaternions(qParI, qTgtW);
      } else {
        tgt.quaternion.copy(qTgtW);
      }

      // force=true — matrixWorldNeedsUpdate is cleared after the initial
      // modelObj.updateMatrixWorld(true); without force the matrixWorld stays
      // at bind-pose so child bones read a stale parent matrix.
      tgt.updateMatrixWorld(true);

      trackQuats[i][frame * 4    ] = tgt.quaternion.x;
      trackQuats[i][frame * 4 + 1] = tgt.quaternion.y;
      trackQuats[i][frame * 4 + 2] = tgt.quaternion.z;
      trackQuats[i][frame * 4 + 3] = tgt.quaternion.w;
    }
    trackTimes[frame] = t;
  }

  // ── 5. Restore target to bind pose ─────────────────────────────────────────
  targetSkeleton.pose();
  modelObj.updateMatrixWorld(true);

  // ── 6. Build output tracks ─────────────────────────────────────────────────
  const tracks = pairs.map(({ tgt }, i) =>
    new THREE.QuaternionKeyframeTrack(
      `${tgt.name}.quaternion`,
      trackTimes,
      trackQuats[i],
    ),
  );

  // Diagnostic: verify motion is captured (f0 vs f-mid should differ for loco)
  const mid = Math.floor(numFrames / 2);
  const f0  = Array.from(trackQuats[0].slice(0, 4)).map(v => v.toFixed(3));
  const fM  = Array.from(trackQuats[0].slice(mid * 4, mid * 4 + 4)).map(v => v.toFixed(3));
  const moving = f0.some((v, k) => Math.abs(parseFloat(v) - parseFloat(fM[k])) > 0.001);
  console.log(
    `[retarget] ✓ "${clip.name}" — ${pairs.length} pairs × ${numFrames} frames` +
    ` | motion=${moving ? "YES" : "NO (check bind pose)"}` +
    `\n  [${pairs[0].tgt.name}] f0=${f0}  f${mid}=${fM}`,
  );

  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

// ─────────────────────────────────────────────────────────────────────────────

interface AnimationLoaderProps {
  mixer: THREE.AnimationMixer | null;
  skeleton: THREE.Skeleton | null;
  modelObj: THREE.Group | null;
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

        const isMixamo = isMixamoClip(sourceClip);
        console.log(
          `[AnimLoader] "${anim.name}" — ${sourceClip.tracks.length} tracks, ` +
          `${sourceClip.duration.toFixed(2)}s, type=${isMixamo ? "Mixamo" : "Native"}`,
        );

        if (!isMixamo) {
          playClip(sourceClip);
          return;
        }

        // ── Mixamo: delta-based pre-bake retarget ─────────────────────────

        const sourceSkeleton = buildSkeletonFromGroup(fbx);
        if (!sourceSkeleton) {
          setLoadError(`No skeleton in animation file: ${anim.name}`);
          return;
        }

        console.log(
          `[retarget] src=${sourceSkeleton.bones.length} mixamo bones` +
          ` | tgt=${skeleton.bones.length} bip001 bones`,
        );
        console.log("[retarget] src bone names:", sourceSkeleton.bones.slice(0, 8).map(b => b.name).join(", "));
        console.log("[retarget] tgt bone names:", skeleton.bones.slice(0, 8).map(b => b.name).join(", "));
        console.log("[retarget] first 5 track names:", sourceClip.tracks.slice(0, 5).map(t => t.name).join(", "));

        const retargeted = deltaRetargetClip(
          fbx,
          sourceSkeleton,
          skeleton,
          modelObj,
          sourceClip,
          BIP001_TO_MIXAMO,
        );

        if (retargeted.tracks.length === 0) {
          setLoadError(`Retargeting produced 0 tracks for: ${anim.name}`);
          return;
        }

        playClip(retargeted);
      },
      undefined,
      (err) => {
        if (!cancelledRef.current) {
          setLoadError(`Failed to load: ${anim.name}`);
          console.error("[AnimLoader] Load error:", err);
        }
      },
    );

    function playClip(clip: THREE.AnimationClip) {
      if (cancelledRef.current) return;

      const maxKeys = clip.tracks.reduce((m, t) => Math.max(m, t.times.length), 0);
      setAnimFrameCount(maxKeys > 1 ? maxKeys : Math.round(clip.duration * 30));

      const { animOverdrive } = useCharacterStore.getState();
      const action = mixer!.clipAction(clip);

      if (anim.loop) {
        action.setLoop(THREE.LoopRepeat, Infinity);
        action.clampWhenFinished = false;
      } else {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      action.timeScale = speed * (animOverdrive / 50);

      if (currentActionRef.current && currentActionRef.current !== action) {
        currentActionRef.current.fadeOut(0.25);
        action.reset().fadeIn(0.25).play();
      } else {
        action.reset().play();
      }

      console.log(`[AnimLoader] ✓ Playing "${anim.name}" timeScale=${action.timeScale.toFixed(2)}`);
      currentActionRef.current = action;
      setLoadError(null);
    }

    return () => { cancelledRef.current = true; };
  }, [mixer, skeleton, modelObj, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta]);

  return null;
}
