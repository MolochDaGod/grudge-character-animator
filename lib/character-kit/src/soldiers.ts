// WW2 soldier character — skins + loader (three-only).
//
// The WW2 low-poly soldier ships as ONE Mixamo FBX (a "mixamorig1:" skeleton)
// carrying four colour skins (Body_<Colour> + Body_Head_<Colour>) plus a set of
// weapon props (Mauser 98 / Grenade / AK / … — owned by the weapon system,
// hidden here).
//
// Because the soldier is Mixamo-rigged just like the Heavy, renaming its bone
// prefix "mixamorig1" -> "mixamorig" lets it inherit the ENTIRE Heavy clip set
// directly through the same AnimationMixer (the documented external-pack →
// Mixamo retarget trick: rename the prefix to inherit clips, no rebake).

import * as THREE from "three";
import { assetLoadError, createFbxLoader, resolveAssetUrl } from "./assetBase";
import {
  captureMixamorigRest,
  normalizeHeavy,
  toonifyCharacterMesh,
  type LoadedHeavy,
} from "./heavyLoad";
import { loadBodyTexture } from "./texture";

export const SOLDIER_MODEL_URL = "/assets/grudges/ww2/ww2-soldier.fbx";

// The soldier FBX references its shared body+weapon atlas under a typo'd,
// mis-cased name ("TextyreWeapon.png") that does not exist on disk — the dev
// server answers that path with index.html, so FBXLoader's auto-resolved map
// never decodes and the body renders untextured. The real shipped atlas (weapon
// colours on top, the four body-colour swatches on the bottom) is
// weapon-texture.png; load it explicitly and assign it to the visible body
// meshes. flipY (true) + sRGB colour space match FBXLoader's own texture
// defaults (loadBodyTexture sets both), so the UVs sample the same orientation.
const SOLDIER_BODY_TEXTURE_URL = "/assets/grudges/ww2/weapon-texture.png";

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

// FBXLoader strips the ":" from FBX node names, so the soldier's Mixamo bones
// load as "mixamorig1Hips" (NOT "mixamorig1:Hips"). Rename the colon-less prefix
// "mixamorig1" -> "mixamorig" so the Heavy clips (authored on "mixamorigHips")
// bind to this skeleton. NOTE: "mixamorig" is itself a prefix of "mixamorig1",
// so always test + slice the longer "mixamorig1" form.
const HEAVY_BONE_PREFIX = "mixamorig";
const SOLDIER_BONE_PREFIX = "mixamorig1";
// Weapon meshes embedded in the soldier FBX — never shown as part of the body
// (the weapon system attaches its own extracted copy to the hand). The colour
// gate below already hides them, but keep this as an explicit belt-and-braces.
const WEAPON_NAME_RE = /mauser|grenade|ak_|m_4|spas|awp|glock/i;

/** Drop hidden colour skins + weapon props so bbox / feet grounding fits ONE body. */
function pruneHiddenMeshes(root: THREE.Object3D): void {
  const drop: THREE.Object3D[] = [];
  root.traverse((node) => {
    if (
      (node instanceof THREE.SkinnedMesh || node instanceof THREE.Mesh) &&
      !node.visible
    ) {
      drop.push(node);
    }
  });
  for (const node of drop) {
    node.parent?.remove(node);
    const mesh = node as THREE.Mesh;
    mesh.geometry?.dispose();
    const mat = mesh.material;
    if (mat) {
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) m.dispose();
    }
  }
}

// Swap a toon material's texture to the explicitly-loaded body atlas, freeing
// the broken FBX-resolved map. The atlas is shared across a skin's two visible
// meshes (body + head); disposeLoadedCharacter disposes it once per mesh, which
// is safe (THREE.Texture.dispose is idempotent).
function applyBodyAtlas(mesh: THREE.Mesh, atlas: THREE.Texture): void {
  const mat = mesh.material;
  const mats = Array.isArray(mat) ? mat : [mat];
  for (const m of mats) {
    const lm = m as THREE.MeshPhongMaterial;
    if (lm.map && lm.map !== atlas) lm.map.dispose();
    lm.map = atlas;
    lm.color.set(0xffffff);
    lm.needsUpdate = true;
  }
}

// Load + normalize one colour skin of the WW2 soldier, returned in the same
// shape as loadHeavy so the rig can drive it with the Heavy clip set.
export function loadSoldier(skin: SoldierSkin): Promise<LoadedHeavy> {
  const url = resolveAssetUrl(SOLDIER_MODEL_URL);
  const texManager = new THREE.LoadingManager();
  texManager.setURLModifier((resourceUrl) =>
    /TextyreWeapon/i.test(resourceUrl)
      ? resolveAssetUrl(SOLDIER_BODY_TEXTURE_URL)
      : resourceUrl,
  );
  return new Promise((resolve, reject) => {
    createFbxLoader(texManager).load(
      url,
      (fbx) => {
        // Load the body atlas alongside the model; degrade to no override (null)
        // if it ever fails so the body still renders rather than crashing.
        loadBodyTexture(SOLDIER_BODY_TEXTURE_URL)
          .catch(() => null)
          .then((atlas) => {
            try {
              // Retarget the rig: rename "mixamorig1*" bones to "mixamorig*" so
              // the Heavy clips (authored against "mixamorig*") bind to this
              // skeleton.
              fbx.traverse((node) => {
                if (node.name.startsWith(SOLDIER_BONE_PREFIX)) {
                  node.name =
                    HEAVY_BONE_PREFIX +
                    node.name.slice(SOLDIER_BONE_PREFIX.length);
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
                  // Normalize the visible body skin to the flat toon/Lambert
                  // material, then assign the real body atlas (the FBX's own map
                  // points at a 404'd filename). Hidden meshes keep their FBX
                  // material — they're never drawn and disposeLoadedCharacter
                  // frees them either way.
                  if (visible) {
                    toonifyCharacterMesh(child);
                    if (atlas) applyBodyAtlas(child, atlas);
                  }
                  child.visible = visible;
                  child.castShadow = visible;
                  child.receiveShadow = visible;
                  // Never frustum-cull body parts: animated bones make the
                  // bind-pose bounding sphere stale, so three can cull a part
                  // while the body roams (it vanishes). Keep them rendering.
                  child.frustumCulled = false;
                  if (visible && child.name) meshNames.push(child.name);
                }
              });

              pruneHiddenMeshes(fbx);
              captureMixamorigRest(fbx);
              normalizeHeavy(fbx);
              const mixer = new THREE.AnimationMixer(fbx);
              resolve({ group: fbx, mixer, meshNames, animProfile: "mixamorig-fbx" });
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
