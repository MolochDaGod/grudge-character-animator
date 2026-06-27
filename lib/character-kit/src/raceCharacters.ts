// Fantasy race loaders for the arpg-game TPS lab — Bip001 champions retargeted
// onto the mixamorig bone namespace so they inherit the Heavy clip set (the same
// external-pack trick as WW2 soldiers: rename bones, drive with Mixamo clips).
// Shown with each race's "unarmed" gear preset (cloth body, no medieval weapon).

import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { assetLoadError, resolveAssetUrl } from "./assetBase";
import { RACE_ASSETS, type RaceId } from "./raceAssets";
import { RACE_GEAR_PRESETS } from "./gearPresets";
import { unifySkeletons } from "./skeleton";
import { renameBipToMixamo } from "./bipToMixamo";
import {
  captureMixamorigRest,
  toonifyCharacterMesh,
  type LoadedHeavy,
} from "./heavyLoad";
import { applyGearPreset } from "./loadCharacter";
import { loadBodyTexture } from "./texture";

const TARGET_HEIGHT = 1.8;

// Fit a Bip001 race model to Heavy TPS space: face +Z (PI/2 yaw), ~1.8u tall,
// feet on y=0, centered on XZ. Unlike normalizeHeavy (Mixamo forward = +Z at
// yaw 0), race FBX models are authored facing +X and need the PI/2 rotation.
function normalizeRaceForTps(fbx: THREE.Object3D): void {
  fbx.rotation.y = Math.PI / 2;
  fbx.updateWorldMatrix(true, true);

  const box = new THREE.Box3();
  let skinned = 0;
  fbx.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh && node.visible) {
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

  fbx.updateWorldMatrix(true, true);
  const box2 = new THREE.Box3();
  fbx.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh && node.visible) box2.expandByObject(node);
  });
  const fit2 = skinned > 0 ? box2 : new THREE.Box3().setFromObject(fbx);
  fbx.position.set(-center.x * scale, -fit2.min.y, -center.z * scale);
}

function applyRaceAtlas(group: THREE.Object3D, atlas: THREE.Texture): void {
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)) return;
    if (!node.visible) return;
    toonifyCharacterMesh(node);
    const mat = node.material;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      const lm = m as THREE.MeshPhongMaterial;
      if (lm.map && lm.map !== atlas) lm.map.dispose();
      lm.map = atlas;
      lm.color.set(0xffffff);
      lm.needsUpdate = true;
    }
  });
}

/** Load one fantasy race champion for the arpg TPS controller. */
export function loadRaceCharacter(raceId: RaceId): Promise<LoadedHeavy> {
  const race = RACE_ASSETS[raceId];
  const preset = RACE_GEAR_PRESETS[raceId].find((p) => p.id === "unarmed");
  if (!preset) {
    return Promise.reject(new Error(`[raceCharacters] no unarmed preset for ${raceId}`));
  }

  const url = resolveAssetUrl(race.modelUrl);
  return new Promise((resolve, reject) => {
    new FBXLoader().load(
      url,
      (fbx) => {
        loadBodyTexture(race.textureUrl)
          .catch(() => null)
          .then((atlas) => {
            try {
              unifySkeletons(fbx);
              renameBipToMixamo(fbx);
              applyGearPreset(fbx, preset.visibleMeshes);

              const meshNames: string[] = [];
              fbx.traverse((child) => {
                if (
                  child instanceof THREE.SkinnedMesh ||
                  child instanceof THREE.Mesh
                ) {
                  child.castShadow = child.visible;
                  child.receiveShadow = child.visible;
                  child.frustumCulled = false;
                  if (child.visible && child.name) meshNames.push(child.name);
                }
              });
              if (atlas) applyRaceAtlas(fbx, atlas);

              captureMixamorigRest(fbx);
              normalizeRaceForTps(fbx);
              const mixer = new THREE.AnimationMixer(fbx);
              resolve({ group: fbx, mixer, meshNames });
            } catch (err) {
              reject(err);
            }
          });
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });
}