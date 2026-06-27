// Fantasy race loaders for the arpg-game TPS lab — the six Bip001 champions use
// the SAME pipeline as /world (unifySkeletons → normalize → baked Bip001 clips).
// Do NOT rename bones to mixamorig: Mixamo FBX clips bind to the wrong rest pose
// and cause floating / broken locomotion on the A-pose Bip001 rig.

import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { assetLoadError, resolveAssetUrl } from "./assetBase";
import { RACE_ASSETS, type RaceId } from "./raceAssets";
import { RACE_GEAR_PRESETS } from "./gearPresets";
import { unifySkeletons } from "./skeleton";
import { toonifyCharacterMesh, type LoadedHeavy } from "./heavyLoad";
import { applyGearPreset, normalizeCharacterGroup } from "./loadCharacter";
import { loadBodyTexture } from "./texture";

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
              applyGearPreset(fbx, preset.visibleMeshes);
              normalizeCharacterGroup(fbx, { targetHeight: 1.8 });

              const meshNames: string[] = [];
              fbx.traverse((child) => {
                if (
                  child instanceof THREE.SkinnedMesh ||
                  child instanceof THREE.Mesh
                ) {
                  toonifyCharacterMesh(child);
                  child.castShadow = child.visible;
                  child.receiveShadow = child.visible;
                  child.frustumCulled = false;
                  if (child.visible && child.name) meshNames.push(child.name);
                }
              });

              if (atlas) {
                fbx.traverse((node) => {
                  if (!(node instanceof THREE.Mesh || node instanceof THREE.SkinnedMesh)) return;
                  if (!node.visible) return;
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

              const mixer = new THREE.AnimationMixer(fbx);
              resolve({
                group: fbx,
                mixer,
                meshNames,
                animProfile: "baked-bip001",
              });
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