import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { assetLoadError, resolveAssetUrl } from "./assetBase";
import { HEAVY_MODEL_URL, heavyClipUrl, type HeavyClip } from "./heavyClips";

export interface LoadedHeavy {
  /** Auto-fit FBX group: ~1.8 units tall, feet on y=0, facing +Z. */
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  meshNames: string[];
}

// Load + normalize the Heavy Mixamo FBX. Unlike the grudge6 race FBX (which the
// kit's normalizeCharacterGroup rotates PI/2 and scales over disjoint skeletons),
// the Heavy is a single clean Mixamo rig: face +Z, scale the whole body to ~1.8u,
// sit feet on y=0, center on XZ.
export function loadHeavy(): Promise<LoadedHeavy> {
  const url = resolveAssetUrl(HEAVY_MODEL_URL);
  return new Promise((resolve, reject) => {
    new FBXLoader().load(
      url,
      (fbx) => {
        try {
          const meshNames: string[] = [];
          fbx.traverse((child) => {
            if (
              child instanceof THREE.SkinnedMesh ||
              child instanceof THREE.Mesh
            ) {
              child.castShadow = true;
              child.receiveShadow = true;
              if (child.name) meshNames.push(child.name);
            }
          });

          normalizeHeavy(fbx);
          const mixer = new THREE.AnimationMixer(fbx);
          resolve({ group: fbx, mixer, meshNames });
        } catch (err) {
          reject(err);
        }
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });
}

// Free a loaded character group's GPU resources (geometry + materials + maps).
// Used when swapping the selectable character so the old model doesn't leak.
// Each character is loaded fresh (no shared source cache), so disposing the
// whole hierarchy is safe; three's dispose() calls are idempotent.
export function disposeLoadedCharacter(group: THREE.Object3D): void {
  group.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    const mat = mesh.material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      const tex = (m as THREE.MeshLambertMaterial).map;
      if (tex) tex.dispose();
      m.dispose();
    }
  });
  group.removeFromParent();
}

const TARGET_HEIGHT = 1.8;

export function normalizeHeavy(fbx: THREE.Object3D): void {
  fbx.rotation.y = 0; // Mixamo local forward is +Z.
  fbx.updateWorldMatrix(true, true);

  const box = new THREE.Box3();
  let skinned = 0;
  fbx.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh) {
      box.expandByObject(node);
      skinned++;
    }
  });
  const fitBox = skinned > 0 ? box : new THREE.Box3().setFromObject(fbx);
  const size = fitBox.getSize(new THREE.Vector3());
  const center = fitBox.getCenter(new THREE.Vector3());
  const height = size.y || Math.max(size.x, size.z) || 1;
  const scale = TARGET_HEIGHT / height;
  fbx.scale.setScalar(scale);

  // Re-measure after scaling to sit feet on y=0 and center XZ.
  fbx.updateWorldMatrix(true, true);
  const box2 = new THREE.Box3();
  fbx.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh) box2.expandByObject(node);
  });
  const fit2 = skinned > 0 ? box2 : new THREE.Box3().setFromObject(fbx);
  fbx.position.set(-center.x * scale, -fit2.min.y, -center.z * scale);
}

// Strip horizontal root translation so a locomotion clip plays in place. Mixamo
// root motion lives on the hips position track; we zero its X/Z to the first
// keyframe (keeping the vertical bob) so the controller owns horizontal motion.
function makeInPlace(clip: THREE.AnimationClip): THREE.AnimationClip {
  for (const track of clip.tracks) {
    if (!track.name.endsWith(".position")) continue;
    if (!/hips/i.test(track.name)) continue;
    const v = track.values;
    if (v.length < 3) continue;
    const x0 = v[0];
    const z0 = v[2];
    for (let i = 0; i + 2 < v.length; i += 3) {
      v[i] = x0;
      v[i + 2] = z0;
    }
  }
  return clip;
}

const clipCache = new Map<string, Promise<THREE.AnimationClip>>();

// Fetch + parse a single Heavy FBX clip, returning its first AnimationClip.
// Results are cached per key for the session.
export function loadHeavyClip(clip: HeavyClip): Promise<THREE.AnimationClip> {
  const cached = clipCache.get(clip.key);
  if (cached) return cached;

  const url = resolveAssetUrl(heavyClipUrl(clip));
  const promise = new Promise<THREE.AnimationClip>((resolve, reject) => {
    new FBXLoader().load(
      url,
      (fbx) => {
        const anim = fbx.animations[0];
        if (!anim) {
          reject(new Error(`[heavy] no animation in clip FBX: ${url}`));
          return;
        }
        anim.name = clip.key;
        resolve(clip.inPlace ? makeInPlace(anim) : anim);
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });
  clipCache.set(clip.key, promise);
  return promise;
}
