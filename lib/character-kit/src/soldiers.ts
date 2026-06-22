// WW2 soldier character — skins + loader (three-only).
//
// The WW2 low-poly soldier ships as ONE Mixamo FBX (a "mixamorig1:" skeleton)
// carrying four colour skins (Body_<Colour> + Body_Head_<Colour>) plus the
// Mauser 98 + Grenade props (those are owned by the weapon system, hidden here).
//
// Because the soldier is Mixamo-rigged just like the Heavy, renaming its bone
// prefix "mixamorig1:" -> "mixamorig:" lets it inherit the ENTIRE Heavy clip set
// directly through the same AnimationMixer (the documented external-pack →
// Mixamo retarget trick: rename the prefix to inherit clips, no rebake).

import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { assetLoadError, resolveAssetUrl } from "./assetBase";
import { normalizeHeavy, toonifyCharacterMesh, type LoadedHeavy } from "./heavyLoad";

export const SOLDIER_MODEL_URL = "/assets/grudges/ww2/ww2-soldier.fbx";

export type SoldierColor = "blue" | "green" | "red" | "yellow";

export interface SoldierSkin {
  /** Stable character id, e.g. "soldier-blue". */
  id: string;
  color: SoldierColor;
  label: string;
}

export const SOLDIER_SKINS: SoldierSkin[] = [
  { id: "soldier-blue", color: "blue", label: "Soldier · Blue" },
  { id: "soldier-green", color: "green", label: "Soldier · Green" },
  { id: "soldier-red", color: "red", label: "Soldier · Red" },
  { id: "soldier-yellow", color: "yellow", label: "Soldier · Yellow" },
];

export const SOLDIER_SKINS_BY_ID: Record<string, SoldierSkin> =
  Object.fromEntries(SOLDIER_SKINS.map((s) => [s.id, s]));

const HEAVY_BONE_PREFIX = "mixamorig:";
const SOLDIER_BONE_PREFIX = "mixamorig1:";
// Weapon meshes embedded in the soldier FBX — never shown as part of the body
// (the weapon system attaches its own extracted copy to the hand).
const WEAPON_NAME_RE = /mauser|grenade/i;

// Load + normalize one colour skin of the WW2 soldier, returned in the same
// shape as loadHeavy so the rig can drive it with the Heavy clip set.
export function loadSoldier(skin: SoldierSkin): Promise<LoadedHeavy> {
  const url = resolveAssetUrl(SOLDIER_MODEL_URL);
  return new Promise((resolve, reject) => {
    new FBXLoader().load(
      url,
      (fbx) => {
        try {
          // Retarget the rig: rename "mixamorig1:*" bones to "mixamorig:*" so the
          // Heavy clips (authored against "mixamorig:") bind to this skeleton.
          fbx.traverse((node) => {
            if (node.name.startsWith(SOLDIER_BONE_PREFIX)) {
              node.name =
                HEAVY_BONE_PREFIX + node.name.slice(SOLDIER_BONE_PREFIX.length);
            }
          });

          // Show only the selected colour skin; hide the other colours + the
          // embedded weapon props.
          const meshNames: string[] = [];
          fbx.traverse((child) => {
            if (
              child instanceof THREE.SkinnedMesh ||
              child instanceof THREE.Mesh
            ) {
              const lower = child.name.toLowerCase();
              const visible =
                !WEAPON_NAME_RE.test(lower) && lower.includes(skin.color);
              // Normalize the visible body skin to the flat toon/Lambert material
              // (preserving its texture map) so it renders solid instead of just
              // casting a shadow. Hidden meshes keep their FBX material — they're
              // never drawn and disposeLoadedCharacter frees them either way.
              if (visible) toonifyCharacterMesh(child);
              child.visible = visible;
              child.castShadow = visible;
              child.receiveShadow = visible;
              // Never frustum-cull body parts: animated bones make the bind-pose
              // bounding sphere stale, so three can cull a part while the body
              // roams (it vanishes). Keep skinned parts always rendering.
              child.frustumCulled = false;
              if (visible && child.name) meshNames.push(child.name);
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
