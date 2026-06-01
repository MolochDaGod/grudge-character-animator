import { useEffect, useRef } from "react";
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import type { AnimationClip as AppAnimClip } from "../../types/animations";
// BIP001_TO_MIXAMO now lives in the store (useCharacterStore.boneMap)
// so the BoneMapEditor can edit it at runtime and retargeting re-runs.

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
// Rotation-only conformation (the "don't stretch the mesh" fix)
//
// MEASURED ROOT CAUSE of mesh stretching:
//   Bip001 animation clips (exported via FBX2glTF / from Unity) bake a
//   TRANSLATION track onto every bone — including bone-offset bones like
//   `Bip001 L Clavicle`, `Bip001 Spine`, `Bip001 Neck`. Those tracks are
//   CONSTANT (they carry no motion) but their values were authored against a
//   different-proportioned skeleton. Example (idle clip vs our model):
//       Bip001 L Clavicle  anim=[0.1111,…]   model rest=[0.1293,…]
//   When the mixer applies that track, it OVERWRITES the model's true bone
//   length with the animation skeleton's length every frame, so the skin is
//   dragged to the wrong place → the character stretches / looks warped.
//
// FIX (same principle as Unity's Humanoid avatar): transfer ROTATIONS only.
//   • bone lengths / offsets come from the MODEL skeleton (correct proportions)
//   • rotations come from the clip (the actual motion)
//   • result: the animation conforms to the mesh instead of reshaping it.
//
// These clips are in-place (root translation is also constant), so dropping all
// translation tracks loses no motion. If true root motion is ever needed, keep
// only the root bone's position track here.
// ─────────────────────────────────────────────────────────────────────────────
function toRotationOnlyClip(clip: THREE.AnimationClip): THREE.AnimationClip {
  const tracks = clip.tracks.filter((t) => t.name.endsWith(".quaternion"));
  const dropped = clip.tracks.length - tracks.length;
  if (dropped > 0) {
    console.log(
      `[AnimLoader] conform "${clip.name}": kept ${tracks.length} rotation ` +
      `track(s), dropped ${dropped} position/scale track(s) that would warp the mesh`,
    );
  }
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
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
  const { setLoadError, setAnimFrameCount, setClipMeta, boneMap } = useCharacterStore();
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

        // ── Mixamo retargeting is DISABLED ────────────────────────────────
        // The delta-based pre-bake produces a broken pose (90° rotation +
        // collapsed bones) that doesn't match the Bip001 rest skeleton.
        // Until a working retarget is in place, leave the character in its
        // natural Bip001 bind pose instead of distorting it.
        console.warn(
          `[AnimLoader] Skipping Mixamo clip "${anim.name}" — ` +
          `retargeting is disabled (deformed character). ` +
          `Holding Bip001 rest pose.`,
        );
        if (currentActionRef.current) {
          currentActionRef.current.fadeOut(0.15);
          currentActionRef.current = null;
        }
        // Reset the live skeleton back to its bind pose so the model is rigid
        // and standing naturally instead of frozen mid-animation.
        skeleton.pose();
        modelObj.updateMatrixWorld(true);
        setAnimFrameCount(Math.round(sourceClip.duration * 30));
        setLoadError(`Mixamo retargeting disabled — "${anim.name}" not played. Pick a native Bip001 clip.`);
      },
      undefined,
      (err) => {
        if (!cancelledRef.current) {
          setLoadError(`Failed to load: ${anim.name}`);
          console.error("[AnimLoader] Load error:", err);
        }
      },
    );

    function playClip(rawClip: THREE.AnimationClip) {
      if (cancelledRef.current) return;

      // Conform to the mesh: rotations only — bone lengths stay the model's,
      // so the character never stretches. (See toRotationOnlyClip above.)
      const clip = toRotationOnlyClip(rawClip);

      const maxKeys = clip.tracks.reduce((m, t) => Math.max(m, t.times.length), 0);
      setAnimFrameCount(maxKeys > 1 ? maxKeys : Math.round(rawClip.duration * 30));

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
  // boneMap intentionally included: changing it triggers a full re-retarget
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mixer, skeleton, modelObj, anim, speed, currentActionRef, setLoadError, setAnimFrameCount, setClipMeta, boneMap]);

  return null;
}
