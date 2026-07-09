import * as THREE from "three";
import { assetLoadError, createGltfLoader, resolveAssetUrl } from "./assetBase";
import { toRotationOnlyClip } from "./anims";
import { normalizeCharacterGroup, type LoadedCharacter } from "./loadCharacter";

export interface BakedPrefabLoadResult extends LoadedCharacter {
  clipsByName: Map<string, THREE.AnimationClip>;
}

function applySkinTint(group: THREE.Object3D, tint: string): void {
  if (!tint || tint === "#ffffff") return;
  const color = new THREE.Color(tint);
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)) return;
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshLambertMaterial) {
        mat.color.multiply(color);
      }
    }
  });
}

/** Load a pre-baked hero prefab GLB (mesh + embedded Bip001 clips + atlas). */
export function loadBakedPrefab(
  glbUrl: string,
  opts: { skinTint?: string } = {},
): Promise<BakedPrefabLoadResult> {
  const url = resolveAssetUrl(glbUrl);
  return new Promise((resolve, reject) => {
    createGltfLoader().load(
      url,
      (gltf) => {
        try {
          const root = gltf.scene as THREE.Group;
          root.traverse((child) => {
            if (child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh) {
              child.castShadow = true;
              child.receiveShadow = true;
            }
          });
          const skeleton = normalizeCharacterGroup(root);
          if (opts.skinTint) applySkinTint(root, opts.skinTint);
          const clipsByName = new Map<string, THREE.AnimationClip>();
          for (const clip of gltf.animations) {
            clipsByName.set(clip.name, toRotationOnlyClip(clip));
          }
          const mixer = new THREE.AnimationMixer(root);
          const meshNames: string[] = [];
          root.traverse((n) => {
            if ((n instanceof THREE.Mesh || n instanceof THREE.SkinnedMesh) && n.name) {
              meshNames.push(n.name);
            }
          });
          resolve({ group: root, skeleton, mixer, meshNames, clipsByName });
        } catch (err) {
          reject(err);
        }
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });
}

export function clipFromBakedPrefab(
  baked: BakedPrefabLoadResult,
  name: string,
  fallback = "idle",
): THREE.AnimationClip {
  const hit =
    baked.clipsByName.get(name) ??
    baked.clipsByName.get(fallback) ??
    baked.clipsByName.values().next().value;
  if (!hit) throw new Error(`baked prefab has no clips (${name})`);
  return hit;
}