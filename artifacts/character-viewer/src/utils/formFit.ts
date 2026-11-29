// Shared helpers for the worge animal forms: a single GLB cache, the standard
// viewer "fit" transform (2.2u tall, feet on the ground, 3/4 facing), and point
// sampling used by the transform morph. AnimalForm and TransformMorph both import
// from here so the morph point cloud lands exactly where the rigged model will.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

export interface LoadedForm {
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
}

// Each animal form is a 14-32MB GLB; cache the parsed result so re-transforming
// into a form you've already used (and sampling it for the morph) is instant.
const formCache = new Map<string, LoadedForm>();
const gltfLoader = new GLTFLoader();

/**
 * Unity clip ranges on FantasyPack1 iguana.fbx (24 fps). The GLB ships one
 * take (`Murloc_wm_armaAction`); we slice named clips for idle/walk/cast.
 */
export const IGUANA_FPS = 24;
export const IGUANA_CLIP_FRAMES: Record<string, readonly [number, number]> = {
  walk: [2, 28],
  run: [35, 55],
  idle: [61, 119],
  idle_battle: [130, 159],
  jump: [170, 205],
  attack1: [210, 230],
  attack2: [230, 250],
  power_attack: [250, 275],
  defence_start: [285, 294],
  defence_end: [295, 310],
  cast1: [320, 350],
  cast2: [350, 383],
  hit1: [390, 405],
  hit2: [405, 415],
  die1: [415, 443],
  die2: [448, 473],
};

export function sliceIguanaClips(clips: THREE.AnimationClip[]): THREE.AnimationClip[] {
  const master =
    clips.find((c) => /armaaction|murloc/i.test(c.name)) ?? clips[0];
  if (!master) return clips;
  const out: THREE.AnimationClip[] = [];
  for (const [name, [start, end]] of Object.entries(IGUANA_CLIP_FRAMES)) {
    out.push(THREE.AnimationUtils.subclip(master, name, start, end, IGUANA_FPS));
  }
  return out.length ? out : clips;
}

export async function loadForm(url: string): Promise<LoadedForm> {
  const cached = formCache.get(url);
  if (cached) return cached;
  const gltf = await gltfLoader.loadAsync(url);
  let clips = gltf.animations;
  if (/\/forms\/iguana\//i.test(url)) clips = sliceIguanaClips(clips);
  const entry: LoadedForm = {
    scene: gltf.scene as THREE.Group,
    clips,
  };
  formCache.set(url, entry);
  return entry;
}

/**
 * Return a clone of `clip` with every bone *translation* track removed so it
 * loops in place — legs still swing (rotation tracks are preserved) but the
 * model never drifts off-centre. Used to turn a forward walk cycle into a
 * "stepping on the spot" idle for forms that ship no static standing idle.
 */
// Strip ROOT-MOTION drift from a clip so a locomotion cycle loops in place
// (legs still swing via rotation, no world translation). Only position tracks
// that exhibit meaningful net horizontal displacement over the clip (i.e. the
// root/hips travel track) are removed; local bone position tracks (bobbing,
// authored offsets) are preserved so the motion doesn't go unnaturally rigid.
export function makeInPlace(clip: THREE.AnimationClip): THREE.AnimationClip {
  const DRIFT_EPS = 0.05; // world units of net XZ travel that counts as root motion
  const tracks = clip.tracks.filter((t) => {
    if (!t.name.endsWith(".position")) return true;
    const v = t.values;
    if (v.length < 6) return true; // single keyframe → no drift to strip
    const dx = v[v.length - 3] - v[0];
    const dz = v[v.length - 1] - v[2];
    const netXZ = Math.hypot(dx, dz);
    return netXZ < DRIFT_EPS; // keep local tracks; drop the travelling root track
  });
  return new THREE.AnimationClip(`${clip.name}__inplace`, clip.duration, tracks);
}

// ── Live humanoid handoff for the transform morph ────────────────────────────
// The rigged humanoid body lives inside <CharacterInner> (Scene.tsx). When a
// human→animal morph begins we want the dissolve cloud to be sampled from the
// ACTUAL on-screen character mesh (not a crude box silhouette), so CharacterInner
// publishes its loaded model here and TransformMorph reads it.
let liveHumanoidRoot: THREE.Object3D | null = null;

export function setLiveHumanoidRoot(obj: THREE.Object3D | null): void {
  liveHumanoidRoot = obj;
}

export function getLiveHumanoidRoot(): THREE.Object3D | null {
  return liveHumanoidRoot;
}

/** Bounding box over SkinnedMesh body parts only (viewer convention). */
export function skinnedBounds(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  let any = false;
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      const m = o as THREE.SkinnedMesh;
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox;
      if (b) {
        box.union(b.clone().applyMatrix4(m.matrixWorld));
        any = true;
      }
    }
  });
  if (!any) box.setFromObject(root);
  return box;
}

/**
 * Clone a form scene and apply the standard viewer fit: scale to a ~2.2u box,
 * feet on y=0, centred on x/z, rotated to a 3/4 view toward the camera. The 3/4
 * angle is corrected for the GLB's native nose axis (`forwardDeg`, +Z = 0) so
 * every form presents at the same angle regardless of how its rig was authored
 * (e.g. the ibex faces −Z natively). Returns the transformed clone (its world
 * matrices are NOT yet updated — call updateWorldMatrix if you need world data).
 */
export function fitFormRoot(scene: THREE.Group, forwardDeg = 0): THREE.Group {
  const root = cloneSkinned(scene) as THREE.Group;
  const box = skinnedBounds(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(size.x, size.y, size.z) || 1;
  const scale = 2.2 / maxDim;
  root.scale.setScalar(scale);
  root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
  root.rotation.y = Math.PI * 0.75 - THREE.MathUtils.degToRad(forwardDeg);
  return root;
}

/**
 * Sample `count` world-space points from every mesh under `root`. Picks random
 * vertices across the merged geometry (cheap, density roughly tracks vertex
 * density) and transforms them by each mesh's world matrix. Bind-pose positions
 * are fine for a 1.5s dissolve.
 */
export function samplePointsFromObject(
  root: THREE.Object3D,
  count: number,
): Float32Array {
  root.updateWorldMatrix(true, true);
  // Only sample meshes that are actually on screen: skip any mesh whose own
  // `.visible` is false or that has a hidden ancestor (the viewer keeps many
  // unequipped/alternate body parts mounted but hidden). Otherwise the dissolve
  // cloud would include gear the character isn't wearing and mismatch the model.
  const isRendered = (o: THREE.Object3D): boolean => {
    let n: THREE.Object3D | null = o;
    while (n) {
      if (!n.visible) return false;
      if (n === root) break;
      n = n.parent;
    }
    return true;
  };
  const ranges: { mesh: THREE.Mesh; start: number; n: number }[] = [];
  let total = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && m.geometry && isRendered(m)) {
      const pos = m.geometry.getAttribute("position");
      if (pos && pos.count > 0) {
        ranges.push({ mesh: m, start: total, n: pos.count });
        total += pos.count;
      }
    }
  });

  const out = new Float32Array(count * 3);
  if (total === 0) return out;

  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const r = Math.floor(Math.random() * total);
    let sel = ranges[0];
    for (const rg of ranges) {
      if (r >= rg.start && r < rg.start + rg.n) {
        sel = rg;
        break;
      }
    }
    const idx = r - sel.start;
    const pos = sel.mesh.geometry.getAttribute("position");
    v.set(pos.getX(idx), pos.getY(idx), pos.getZ(idx)).applyMatrix4(
      sel.mesh.matrixWorld,
    );
    out[i * 3] = v.x;
    out[i * 3 + 1] = v.y;
    out[i * 3 + 2] = v.z;
  }
  return out;
}

// Rough humanoid silhouette (~2u tall) used as the source/target cloud for
// human↔animal morphs, since the live humanoid mesh isn't easily sampleable.
// Parts are sampled by area weight so the figure reads as a person made of motes.
const HUMANOID_PARTS: {
  w: number;
  min: [number, number, number];
  max: [number, number, number];
}[] = [
  { w: 0.08, min: [-0.16, 1.62, -0.16], max: [0.16, 1.94, 0.16] }, // head
  { w: 0.32, min: [-0.24, 0.86, -0.13], max: [0.24, 1.62, 0.13] }, // torso
  { w: 0.08, min: [-0.26, 0.78, -0.14], max: [0.26, 0.92, 0.14] }, // hips
  { w: 0.08, min: [-0.44, 0.92, -0.08], max: [-0.26, 1.56, 0.08] }, // left arm
  { w: 0.08, min: [0.26, 0.92, -0.08], max: [0.44, 1.56, 0.08] }, // right arm
  { w: 0.18, min: [-0.22, 0.0, -0.1], max: [-0.02, 0.86, 0.12] }, // left leg
  { w: 0.18, min: [0.02, 0.0, -0.1], max: [0.22, 0.86, 0.12] }, // right leg
];

export function humanoidPoints(count: number): Float32Array {
  const out = new Float32Array(count * 3);
  let wsum = 0;
  for (const p of HUMANOID_PARTS) wsum += p.w;
  for (let i = 0; i < count; i++) {
    let r = Math.random() * wsum;
    let part = HUMANOID_PARTS[0];
    for (const p of HUMANOID_PARTS) {
      if (r < p.w) {
        part = p;
        break;
      }
      r -= p.w;
    }
    out[i * 3] = part.min[0] + Math.random() * (part.max[0] - part.min[0]);
    out[i * 3 + 1] = part.min[1] + Math.random() * (part.max[1] - part.min[1]);
    out[i * 3 + 2] = part.min[2] + Math.random() * (part.max[2] - part.min[2]);
  }
  return out;
}
