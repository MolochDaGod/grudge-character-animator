import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetLoadError, resolveAssetUrl } from "./assetBase";
import { toonifyCharacterMesh } from "./heavyLoad";

const RACALVIN_URL = "/assets/danger/racalvin.glb";
const TARGET_HEIGHT = 1.8;

export interface LoadedRacalvin {
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  meshNames: string[];
  animProfile: "gltf-native";
}

function normalizeGlb(root: THREE.Object3D): void {
  root.rotation.y = 0;
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const scale = TARGET_HEIGHT / (size.y || 1);
  root.scale.setScalar(scale);
  root.updateWorldMatrix(true, true);
  const box2 = new THREE.Box3().setFromObject(root);
  const center = box2.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -box2.min.y, -center.z);
}

/** Load Racalvin the Pirate King (Meshy GLB + bundled native clips). */
export function loadRacalvin(): Promise<LoadedRacalvin> {
  const url = resolveAssetUrl(RACALVIN_URL);
  return new Promise((resolve, reject) => {
    new GLTFLoader().load(
      url,
      (gltf) => {
        const meshNames: string[] = [];
        gltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh || child instanceof THREE.SkinnedMesh) {
            toonifyCharacterMesh(child);
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.name) meshNames.push(child.name);
          }
        });
        normalizeGlb(gltf.scene);
        gltf.scene.userData.gltfClips = gltf.animations;
        const mixer = new THREE.AnimationMixer(gltf.scene);
        resolve({
          group: gltf.scene,
          mixer,
          meshNames,
          animProfile: "gltf-native",
        });
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });
}