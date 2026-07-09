import * as THREE from "three";
import { DEFAULT_BONE_MAP } from "../types/boneMap";
import { boneDepth, canonicalBoneMap, findMappedBone, resolveBonePairs } from "./skeletonUtils";

// Matches bake-anims.mjs CHILD_FOR_DIR + direction fix (T-pose source vs A-pose target).
const CHILD_FOR_DIR: Record<string, string> = {
  Bip001_Spine: "Bip001_Neck",
  Bip001_Neck: "Bip001_Head",
  Bip001_L_Clavicle: "Bip001_L_UpperArm",
  Bip001_L_UpperArm: "Bip001_L_Forearm",
  Bip001_L_Forearm: "Bip001_L_Hand",
  Bip001_R_Clavicle: "Bip001_R_UpperArm",
  Bip001_R_UpperArm: "Bip001_R_Forearm",
  Bip001_R_Forearm: "Bip001_R_Hand",
  Bip001_L_Thigh: "Bip001_L_Calf",
  Bip001_L_Calf: "Bip001_L_Foot",
  Bip001_R_Thigh: "Bip001_R_Calf",
  Bip001_R_Calf: "Bip001_R_Foot",
};

export interface RetargetResult {
  clip: THREE.AnimationClip;
  pairs: number;
  frames: number;
  moving: boolean;
}

/**
 * Offline Mixamo → Bip001 bake (bind-relative transfer). Port of tools/bake-anims.mjs
 * for in-browser preview inside the Retarget Lab.
 */
export function retargetClipToBip001(
  targetRoot: THREE.Object3D,
  sourceRoot: THREE.Object3D,
  clip: THREE.AnimationClip,
  boneMap: Record<string, string> = DEFAULT_BONE_MAP,
): RetargetResult {
  targetRoot.updateMatrixWorld(true);
  sourceRoot.updateMatrixWorld(true);

  const targetBones = canonicalBoneMap(targetRoot);
  const srcBones = canonicalBoneMap(sourceRoot);

  const tgtBindWorld = new Map<string, THREE.Quaternion>();
  const tgtBindLocal = new Map<string, THREE.Quaternion>();
  const tgtBindPos = new Map<string, THREE.Vector3>();
  targetBones.forEach((b, name) => {
    tgtBindWorld.set(name, b.getWorldQuaternion(new THREE.Quaternion()));
    tgtBindLocal.set(name, b.quaternion.clone());
    tgtBindPos.set(name, b.getWorldPosition(new THREE.Vector3()));
  });

  const resetTarget = (): void => {
    targetBones.forEach((b, name) => {
      const q = tgtBindLocal.get(name);
      if (q) b.quaternion.copy(q);
    });
    targetRoot.updateMatrixWorld(true);
  };

  const srcBindWorld = new Map<string, THREE.Quaternion>();
  const srcBindPos = new Map<string, THREE.Vector3>();
  srcBones.forEach((b, name) => {
    srcBindWorld.set(name, b.getWorldQuaternion(new THREE.Quaternion()));
    srcBindPos.set(name, b.getWorldPosition(new THREE.Vector3()));
  });

  const srcQuatTracks = new Map<string, THREE.QuaternionKeyframeTrack>();
  for (const t of clip.tracks) {
    const dot = t.name.lastIndexOf(".");
    if (dot < 0 || t.name.slice(dot + 1) !== "quaternion") continue;
    if (t instanceof THREE.QuaternionKeyframeTrack) {
      srcQuatTracks.set(t.name.slice(0, dot), t);
    }
  }

  const qSlerp = new THREE.Quaternion();
  const sampleQuat = (track: THREE.QuaternionKeyframeTrack, time: number, out: THREE.Quaternion): void => {
    const { times, values } = track;
    const n = times.length;
    if (n === 0) {
      out.set(0, 0, 0, 1);
      return;
    }
    if (time <= times[0]) {
      out.set(values[0], values[1], values[2], values[3]);
      return;
    }
    if (time >= times[n - 1]) {
      const i = (n - 1) * 4;
      out.set(values[i], values[i + 1], values[i + 2], values[i + 3]);
      return;
    }
    let lo = 0;
    let hi = n - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (times[mid] <= time) lo = mid;
      else hi = mid;
    }
    const t0 = times[lo];
    const t1 = times[hi];
    const alpha = t1 > t0 ? (time - t0) / (t1 - t0) : 0;
    const i0 = lo * 4;
    const i1 = hi * 4;
    out.set(values[i0], values[i0 + 1], values[i0 + 2], values[i0 + 3]);
    qSlerp.set(values[i1], values[i1 + 1], values[i1 + 2], values[i1 + 3]);
    out.slerp(qSlerp, alpha);
  };

  type Pair = {
    tgt: THREE.Bone;
    src: THREE.Bone;
    sBindInv: THREE.Quaternion;
    qFix: THREE.Quaternion;
    tBind: THREE.Quaternion;
    tgtTrackName: string;
  };

  const pairs: Pair[] = [];
  for (const [tgtFbx, srcFbx] of Object.entries(boneMap)) {
    const tgt = findMappedBone(targetBones, tgtFbx);
    const src = findMappedBone(srcBones, srcFbx);
    if (!tgt || !src) continue;
    const sBind = srcBindWorld.get(src.name);
    const tBind = tgtBindWorld.get(tgt.name);
    if (!sBind || !tBind) continue;

    const qFix = new THREE.Quaternion();
    const tChildFbx = CHILD_FOR_DIR[tgtFbx];
    const sChildFbx = tChildFbx ? boneMap[tChildFbx] : null;
    if (tChildFbx && sChildFbx) {
      const tChild = findMappedBone(targetBones, tChildFbx);
      const sChild = findMappedBone(srcBones, sChildFbx);
      if (tChild && sChild) {
        const tDir = tgtBindPos.get(tChild.name)!.clone().sub(tgtBindPos.get(tgt.name)!);
        const sDir = srcBindPos.get(sChild.name)!.clone().sub(srcBindPos.get(src.name)!);
        if (tDir.lengthSq() > 1e-8 && sDir.lengthSq() > 1e-8) {
          qFix.setFromUnitVectors(tDir.normalize(), sDir.normalize());
        }
      }
    }

    pairs.push({
      tgt,
      src,
      sBindInv: sBind.clone().invert(),
      qFix,
      tBind,
      tgtTrackName: `${tgt.name}.quaternion`,
    });
  }
  pairs.sort((a, b) => boneDepth(a.tgt) - boneDepth(b.tgt));

  const fps = 30;
  const numFrames = Math.max(2, Math.round(clip.duration * fps));
  const dt = clip.duration / (numFrames - 1);
  const times = new Float32Array(numFrames);
  const quats = pairs.map(() => new Float32Array(numFrames * 4));

  const qWorld = new THREE.Quaternion();
  const qParInv = new THREE.Quaternion();
  const qLocal = new THREE.Quaternion();
  const srcCur = new THREE.Quaternion();

  resetTarget();

  for (let f = 0; f < numFrames; f++) {
    const t = f * dt;
    times[f] = t;

    for (const [name, track] of srcQuatTracks) {
      const b = srcBones.get(name);
      if (!b) continue;
      sampleQuat(track, t, b.quaternion);
    }
    sourceRoot.updateMatrixWorld(true);

    for (let i = 0; i < pairs.length; i++) {
      const { tgt, src, sBindInv, qFix, tBind } = pairs[i];
      src.getWorldQuaternion(srcCur);
      qWorld.copy(srcCur).multiply(sBindInv).multiply(qFix).multiply(tBind);
      if (tgt.parent) {
        tgt.parent.getWorldQuaternion(qParInv).invert();
        qLocal.copy(qParInv).multiply(qWorld);
      } else {
        qLocal.copy(qWorld);
      }
      tgt.quaternion.copy(qLocal);
      tgt.updateMatrixWorld(true);
      quats[i][f * 4] = qLocal.x;
      quats[i][f * 4 + 1] = qLocal.y;
      quats[i][f * 4 + 2] = qLocal.z;
      quats[i][f * 4 + 3] = qLocal.w;
    }
  }

  resetTarget();

  const tracks = pairs.map(
    (p, i) => new THREE.QuaternionKeyframeTrack(p.tgtTrackName, times, quats[i]),
  );
  const out = new THREE.AnimationClip(clip.name || "retargeted", clip.duration, tracks);

  let moving = false;
  if (quats.length) {
    const a = quats[0].slice(0, 4);
    const m = quats[0].slice((numFrames >> 1) * 4, (numFrames >> 1) * 4 + 4);
    moving = a.some((v, k) => Math.abs(v - m[k]) > 1e-3);
  }

  return { clip: out, pairs: pairs.length, frames: numFrames, moving };
}

/** Map a source track bone name to an interpolant key on the loaded source skeleton. */
export function normalizeClipBoneNames(clip: THREE.AnimationClip, sourceRoot: THREE.Object3D): void {
  const srcBones = canonicalBoneMap(sourceRoot);
  for (const track of clip.tracks) {
    const dot = track.name.lastIndexOf(".");
    if (dot < 0) continue;
    const bone = track.name.slice(0, dot);
    const prop = track.name.slice(dot);
    if (srcBones.has(bone)) continue;
    const alt = bone.replace(/mixamorig/, "mixamorig:");
    if (srcBones.has(alt)) track.name = alt + prop;
  }
}

export function countMappedPairs(targetRoot: THREE.Object3D, sourceRoot: THREE.Object3D): number {
  return resolveBonePairs(targetRoot, sourceRoot).length;
}