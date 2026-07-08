import * as THREE from "three";
import { DEFAULT_BONE_MAP } from "../types/boneMap";

/** Shallowest bone per name (BFS) — matches bake-anims.mjs canonicalBoneMap. */
export function canonicalBoneMap(root: THREE.Object3D): Map<string, THREE.Bone> {
  const map = new Map<string, THREE.Bone>();
  const q = [...root.children];
  while (q.length) {
    const n = q.shift()!;
    if ((n as THREE.Bone).isBone && !map.has(n.name)) map.set(n.name, n as THREE.Bone);
    q.push(...n.children);
  }
  return map;
}

/** FBXLoader style (underscore, no colon) ↔ GLB node names (spaces, colons). */
export function boneNameVariants(fbxStyle: string): string[] {
  const out = new Set<string>([fbxStyle]);
  out.add(fbxStyle.replace(/_/g, " "));
  if (fbxStyle.startsWith("mixamorig") && !fbxStyle.includes(":")) {
    const tail = fbxStyle.slice("mixamorig".length);
    out.add(`mixamorig:${tail}`);
  }
  if (fbxStyle.startsWith("mixamorig:")) {
    out.add(fbxStyle.replace("mixamorig:", "mixamorig"));
  }
  return [...out];
}

export function findMappedBone(
  bones: Map<string, THREE.Bone>,
  fbxStyleName: string,
): THREE.Bone | null {
  for (const v of boneNameVariants(fbxStyleName)) {
    const b = bones.get(v);
    if (b) return b;
  }
  return null;
}

export function isMixamoRoot(root: THREE.Object3D): boolean {
  let found = false;
  root.traverse((c) => {
    if (/^mixamorig/i.test(c.name)) found = true;
  });
  return found;
}

export function boneDepth(b: THREE.Bone): number {
  let d = 0;
  let cur: THREE.Object3D | null = b.parent;
  while (cur) {
    if ((cur as THREE.Bone).isBone) d++;
    cur = cur.parent;
  }
  return d;
}

/** Resolve DEFAULT_BONE_MAP pairs against two loaded skeleton roots. */
export function resolveBonePairs(
  targetRoot: THREE.Object3D,
  sourceRoot: THREE.Object3D,
  map: Record<string, string> = DEFAULT_BONE_MAP,
): { tgt: THREE.Bone; src: THREE.Bone; tgtName: string; srcName: string }[] {
  const tgtBones = canonicalBoneMap(targetRoot);
  const srcBones = canonicalBoneMap(sourceRoot);
  const pairs: { tgt: THREE.Bone; src: THREE.Bone; tgtName: string; srcName: string }[] = [];
  for (const [tgtFbx, srcFbx] of Object.entries(map)) {
    const tgt = findMappedBone(tgtBones, tgtFbx);
    const src = findMappedBone(srcBones, srcFbx);
    if (tgt && src) pairs.push({ tgt, src, tgtName: tgt.name, srcName: src.name });
  }
  pairs.sort((a, b) => boneDepth(a.tgt) - boneDepth(b.tgt));
  return pairs;
}