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
              toonifyCharacterMesh(child);
              child.castShadow = true;
              child.receiveShadow = true;
              // Never frustum-cull body parts. Once the mixer + IK move bones the
              // bind-pose bounding sphere is stale, so three can cull a part (e.g.
              // the hands) while the body roams — it vanishes. Skinned parts must
              // always render.
              child.frustumCulled = false;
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
      const tex = (m as THREE.MeshPhongMaterial).map;
      if (tex) tex.dispose();
      m.dispose();
    }
  });
  group.removeFromParent();
}

// Replace whatever material the FBX shipped with the flat toon/Lambert material
// the rest of the codebase uses (matching weapons.ts + character-viewer),
// preserving the source texture map when present. FBX character materials can
// load transparent / colorWrite-quirky / with an unresolved map and render
// invisible under our lights while still casting shadows; a plain
// MeshLambertMaterial({ map, color: white }) renders the body solid and lets the
// texture drive all colour. The reused map is NOT cloned — the loaded FBX group
// owns it for its lifetime, and disposeLoadedCharacter frees exactly these
// materials + maps (no shared cache: every character is loaded fresh).
export function toonifyCharacterMesh(mesh: THREE.Mesh): void {
  const src = mesh.material;
  const srcMats = Array.isArray(src) ? src : [src];
  const next = srcMats.map((m) => {
    const sm = m as THREE.MeshStandardMaterial | undefined;
    const map = sm?.map ?? null;
    // Crisp the texture at the shallow ARPG camera angles: anisotropic filtering
    // stops the body atlas smearing into mush across the floor-grazing view.
    // (8 is a safe request — three clamps it to the GPU's max on upload.)
    if (map && map.anisotropy < 8) {
      map.anisotropy = 8;
      map.needsUpdate = true;
    }
    // With a texture, the map drives all colour (white tint) per the flat-toon
    // material spec. With NO map, the material's diffuse COLOR is the only colour
    // source (e.g. the untextured, flat-coloured WW2 soldier skins) — preserve it
    // instead of forcing white, which would render the part blank. Omit the `map`
    // key entirely when null so three doesn't warn ("parameter 'map' has value
    // of undefined").
    //
    // MeshPhong (not Lambert): the map still drives all base colour, but a low,
    // cool specular + modest shininess gives armour/leather a subtle sheen under
    // the rig lights — matching the character-viewer's Phong look instead of the
    // dead-flat Lambert shading. Specular stays dark so it reads stylised, not
    // plasticky.
    return new THREE.MeshPhongMaterial(
      map
        ? { map, color: 0xffffff, specular: 0x20262e, shininess: 18 }
        : {
            color: sm?.color?.getHex() ?? 0xffffff,
            specular: 0x14181d,
            shininess: 12,
          },
    );
  });
  // Free the discarded FBX materials. material.dispose() does NOT touch its
  // textures, so the map reused above survives on the new Phong material.
  for (const m of srcMats) if (m) m.dispose();
  mesh.material = Array.isArray(src) ? next : next[0];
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

// racShooter rifle pack → mixamorig rig bone rename. The pack is authored on a
// bare-bone skeleton (`Hips`, `Spine01`, `neck`, `Armature`, …); map each joint
// onto its `mixamorig*` equivalent so the tracks bind to the shared Heavy/soldier
// rig. The `Armature` root has no counterpart and is dropped. (FBXLoader strips
// the `mixamorig:` colon, so the rig's bones are named `mixamorigHips` etc.)
const RAC_BONE_RENAME: Record<string, string> = {
  Hips: "mixamorigHips",
  Spine: "mixamorigSpine",
  Spine01: "mixamorigSpine1",
  Spine02: "mixamorigSpine2",
  neck: "mixamorigNeck",
  Head: "mixamorigHead",
  LeftShoulder: "mixamorigLeftShoulder",
  LeftArm: "mixamorigLeftArm",
  LeftForeArm: "mixamorigLeftForeArm",
  RightShoulder: "mixamorigRightShoulder",
  RightArm: "mixamorigRightArm",
  RightForeArm: "mixamorigRightForeArm",
  LeftUpLeg: "mixamorigLeftUpLeg",
  LeftLeg: "mixamorigLeftLeg",
  LeftFoot: "mixamorigLeftFoot",
  RightUpLeg: "mixamorigRightUpLeg",
  RightLeg: "mixamorigRightLeg",
  RightFoot: "mixamorigRightFoot",
};

// Rename each track's bone to its mixamorig equivalent, dropping any track whose
// bone has no mapping (the rig root). Mutates + returns the clip.
function retargetRacClip(clip: THREE.AnimationClip): THREE.AnimationClip {
  const kept: THREE.KeyframeTrack[] = [];
  for (const track of clip.tracks) {
    const dot = track.name.indexOf(".");
    const bone = dot >= 0 ? track.name.slice(0, dot) : track.name;
    const prop = dot >= 0 ? track.name.slice(dot) : "";
    const mapped = RAC_BONE_RENAME[bone];
    if (!mapped) continue;
    track.name = mapped + prop;
    kept.push(track);
  }
  clip.tracks = kept;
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
        // Retarget the rifle pack's bare-bone skeleton onto the mixamorig rig
        // BEFORE in-place stripping (which keys off the now-renamed hips track).
        const bound = clip.retarget ? retargetRacClip(anim) : anim;
        resolve(clip.inPlace ? makeInPlace(bound) : bound);
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });
  clipCache.set(clip.key, promise);
  return promise;
}
