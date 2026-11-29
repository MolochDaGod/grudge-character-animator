import * as THREE from "three";
import { assetLoadError, createFbxLoader, resolveAssetUrl } from "./assetBase";
import { HEAVY_MODEL_URL, heavyClipUrl, type HeavyClip } from "./heavyClips";
import { loadBakedClip } from "./anims";
import { loadBodyTexture } from "./texture";

/** How locomotion clips bind to this model's skeleton. */
export type CharacterAnimProfile =
  | "mixamorig-fbx"
  | "baked-bip001"
  | "gltf-native"
  | "racalvin-fbx";

export interface LoadedHeavy {
  /** Auto-fit FBX group: ~1.8 units tall, feet on y=0, facing +Z. */
  group: THREE.Group;
  mixer: THREE.AnimationMixer;
  meshNames: string[];
  /** mixamorig-fbx = Heavy/WW2 FBX clips; baked-bip001 = rotation-only JSON clips. */
  animProfile: CharacterAnimProfile;
  /** Toon RTS kit: class anim pack + weapons live on the GLB (no FBX gun attach). */
  animPack?: import("./anims").AnimPack;
  kitEmbeddedWeapons?: boolean;
}

export interface MixamoGrudgeLoadOpts {
  modelUrl: string;
  /** Squad skin atlas — applied when the FBX has no map or when using the Heavy fallback rig. */
  textureUrl?: string;
  /** Defaults to HEAVY_MODEL_URL when the primary FBX is not staged yet. */
  fallbackModelUrl?: string;
  /** Optional bone-prefix retarget (WW2 soldier mixamorig1 → mixamorig). */
  prepareRig?: (fbx: THREE.Object3D) => void;
  /** Hide meshes that should not contribute to bbox / rendering (soldier colour gate). */
  isMeshVisible?: (mesh: THREE.Mesh) => boolean;
}

function applyTextureAtlas(mesh: THREE.Mesh, atlas: THREE.Texture): void {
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

function finalizeMixamoFbx(
  fbx: THREE.Object3D,
  opts: {
    atlas: THREE.Texture | null;
    isMeshVisible?: (mesh: THREE.Mesh) => boolean;
  },
): LoadedHeavy {
  const meshNames: string[] = [];
  fbx.traverse((child) => {
    if (!(child instanceof THREE.SkinnedMesh || child instanceof THREE.Mesh)) return;
    const visible = opts.isMeshVisible ? opts.isMeshVisible(child) : true;
    if (visible) {
      toonifyCharacterMesh(child);
      if (opts.atlas) applyTextureAtlas(child, opts.atlas);
    }
    child.visible = visible;
    child.castShadow = visible;
    child.receiveShadow = visible;
    child.frustumCulled = false;
    if (visible && child.name) meshNames.push(child.name);
  });
  captureMixamorigRest(fbx);
  normalizeHeavy(fbx);
  const mixer = new THREE.AnimationMixer(fbx);
  return { group: fbx as THREE.Group, mixer, meshNames, animProfile: "mixamorig-fbx" };
}

function loadMixamoFbx(url: string, opts: MixamoGrudgeLoadOpts): Promise<LoadedHeavy> {
  const resolved = resolveAssetUrl(url);
  return new Promise((resolve, reject) => {
    const atlasPromise = opts.textureUrl
      ? loadBodyTexture(opts.textureUrl).catch(() => null)
      : Promise.resolve(null);
    atlasPromise.then((atlas) => {
      createFbxLoader().load(
        resolved,
        (fbx) => {
          try {
            opts.prepareRig?.(fbx);
            resolve(finalizeMixamoFbx(fbx, { atlas, isMeshVisible: opts.isMeshVisible }));
          } catch (err) {
            reject(err);
          }
        },
        undefined,
        (err) => reject(assetLoadError(resolved, err)),
      );
    });
  });
}

/** Load a mixamorig FBX body; falls back to Heavy when the primary model is not on disk/CDN yet. */
export function loadMixamoGrudge(opts: MixamoGrudgeLoadOpts): Promise<LoadedHeavy> {
  return loadMixamoFbx(opts.modelUrl, opts).catch(() =>
    loadMixamoFbx(opts.fallbackModelUrl ?? HEAVY_MODEL_URL, opts),
  );
}

// Load + normalize the Heavy Mixamo FBX. Unlike the grudge6 race FBX (which the
// kit's normalizeCharacterGroup rotates PI/2 and scales over disjoint skeletons),
// the Heavy is a single clean Mixamo rig: face +Z, scale the whole body to ~1.8u,
// sit feet on y=0, center on XZ.
export function loadHeavy(): Promise<LoadedHeavy> {
  return loadMixamoGrudge({ modelUrl: HEAVY_MODEL_URL });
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

// The mixamorig rig's rest-pose local rotations, captured once from the first
// loaded character (Heavy or soldier — they share the same Mixamo rig). The RAC
// rifle / pistol-fire packs are authored on a DIFFERENT bare-bone skeleton whose
// rest pose differs sharply (its hips bind is pitched ~125° vs the mixamorig's
// 0°), so binding those clips by track-rename alone applies the wrong absolute
// rotations and face-plants the body. retargetRacClip re-anchors each clip pose
// onto this rest to correct it. First capture wins (the rests are equivalent
// across characters); idempotent.
const mixamorigRest = new Map<string, THREE.Quaternion>();

export function captureMixamorigRest(fbx: THREE.Object3D): void {
  fbx.traverse((node) => {
    const bone = node as THREE.Bone;
    if (
      bone.isBone &&
      bone.name.startsWith("mixamorig") &&
      !mixamorigRest.has(bone.name)
    ) {
      mixamorigRest.set(bone.name, bone.quaternion.clone());
    }
  });
}

// Fit + center over only the VISIBLE skinned meshes. The WW2 soldier FBX carries
// four colour variants laid out side-by-side along X (only one is shown at a
// time); measuring over ALL of them put `center` in the empty space between
// variants — the visible body then rendered offset to one side and slightly
// mis-scaled ("xyz is off"). loadSoldier sets visibility BEFORE calling this, so
// honouring `.visible` fits the single shown body. The Heavy shows every mesh, so
// it is unaffected.
export function normalizeHeavy(fbx: THREE.Object3D): void {
  fbx.rotation.y = 0; // Mixamo local forward is +Z.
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
  const height = size.y || Math.max(size.x, size.z) || 1;
  const scale = TARGET_HEIGHT / height;
  fbx.scale.setScalar(scale);

  // Re-measure after scaling to sit feet on y=0 and center XZ.
  fbx.updateWorldMatrix(true, true);
  const box2 = new THREE.Box3();
  fbx.traverse((node) => {
    if (node instanceof THREE.SkinnedMesh && node.visible) box2.expandByObject(node);
  });
  const fit2 = skinned > 0 ? box2 : new THREE.Box3().setFromObject(fbx);
  const grounded = fit2.getCenter(new THREE.Vector3());
  // Use the POST-scale bbox for all axes so XZ centering matches the scaled
  // visible body (pre-scale center × scale drifts when child meshes are offset).
  fbx.position.set(-grounded.x, -fit2.min.y, -grounded.z);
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

// Convert a clip to an ADDITIVE upper-body overlay (firing recoil): drop the hips
// position track entirely (so it contributes NO root translation — no hop) and
// make every remaining track additive relative to the clip's first frame. Played
// on top of locomotion with AdditiveAnimationBlendMode, this layers the authored
// recoil over the running legs instead of replacing the whole body.
// Exported so the headless leg-retarget guard (scripts/validate-leg-retarget) can
// assert the overlay's defining properties (no root translation, frame-0-relative)
// against the REAL transform instead of a copy.
export function makeAdditiveOverlay(clip: THREE.AnimationClip): THREE.AnimationClip {
  clip.tracks = clip.tracks.filter(
    (t) => !(t.name.endsWith(".position") && /hips/i.test(t.name)),
  );
  THREE.AnimationUtils.makeClipAdditive(clip);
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

// Capture the rest-pose local rotations of the clip FBX's own (bare-bone) source
// skeleton — needed to re-anchor each pose onto the mixamorig rest.
// Exported so the headless leg-retarget guard (scripts/validate-leg-retarget) can
// drive the REAL retarget path instead of a copy.
export function captureSourceRest(fbx: THREE.Object3D): Map<string, THREE.Quaternion> {
  const rest = new Map<string, THREE.Quaternion>();
  fbx.traverse((node) => {
    const bone = node as THREE.Bone;
    if (bone.isBone && !rest.has(bone.name)) rest.set(bone.name, bone.quaternion.clone());
  });
  return rest;
}

// The RAC leg bones (`*UpLeg`, `*Leg`, `*Foot`) share the SAME bone-offset
// geometry as the mixamorig rig, so the source's local rotations bind to them
// FAITHFULLY by track-rename alone. Applying the re-anchor correction (below) to
// them does NOT help — it injects a spurious rest-quaternion delta that scrambles
// the legs by 90-150° on the locomotion clips (the "bowed / splayed legs" bug,
// worst while moving in the rifle stance). The torso/arm bones, by contrast, DO
// need the correction or the whole body face-plants (their rest frames genuinely
// differ). So we re-anchor everything EXCEPT the legs, which pass through raw.
// (Verified headlessly: raw legs reproduce the authored source 1:1 while the
// corrected torso keeps the body upright.)
const RAC_LEG_BONE = /(?:Leg|Foot)$/;

// Retarget a RAC pack clip (authored on a bare-bone skeleton) onto the mixamorig
// rig. Renaming tracks alone is NOT enough for the torso: the two skeletons have
// different rest poses (the RAC hips bind is pitched ~125° vs mixamorig 0°), so
// applying the RAC's absolute local rotations to those mixamorig bones tips the
// whole body flat (face-plant). For each NON-leg quaternion track we re-anchor the
// source pose onto the target rest:  q_target = Rt · inv(Rs) · q_source  where Rs
// is the source bone's rest and Rt the mixamorig bone's rest. Leg bones bind raw
// (see RAC_LEG_BONE). The hips POSITION track is dropped: it is authored in the
// source armature's space and applied raw flings the body metres away; the
// mixamorig rest hip height + normalizeHeavy + the controller own placement.
// Mutates + returns the clip.
// Exported so the headless leg-retarget guard (scripts/validate-leg-retarget) can
// drive the REAL retarget path instead of a copy.
export function retargetRacClip(
  clip: THREE.AnimationClip,
  srcRest: Map<string, THREE.Quaternion>,
): THREE.AnimationClip {
  const kept: THREE.KeyframeTrack[] = [];
  const correction = new THREE.Quaternion();
  const q = new THREE.Quaternion();
  for (const track of clip.tracks) {
    const dot = track.name.indexOf(".");
    const bone = dot >= 0 ? track.name.slice(0, dot) : track.name;
    const prop = dot >= 0 ? track.name.slice(dot) : "";
    const mapped = RAC_BONE_RENAME[bone];
    if (!mapped) continue;
    if (prop === ".position") {
      if (/hips/i.test(bone)) continue; // drop the flinging root translation
      track.name = mapped + prop;
      kept.push(track);
      continue;
    }
    if (prop === ".quaternion") {
      const Rs = srcRest.get(bone);
      const Rt = mixamorigRest.get(mapped);
      // Leg bones pass through raw — they bind faithfully by rename; correcting
      // them is what scrambles the legs.
      if (Rs && Rt && !RAC_LEG_BONE.test(bone)) {
        correction.copy(Rt).multiply(Rs.clone().invert()); // Rt · inv(Rs)
        const v = track.values;
        for (let i = 0; i + 3 < v.length; i += 4) {
          q.set(v[i], v[i + 1], v[i + 2], v[i + 3]).premultiply(correction);
          v[i] = q.x;
          v[i + 1] = q.y;
          v[i + 2] = q.z;
          v[i + 3] = q.w;
        }
      }
      track.name = mapped + prop;
      kept.push(track);
      continue;
    }
    track.name = mapped + prop;
    kept.push(track);
  }
  clip.tracks = kept;
  return clip;
}

const clipCache = new Map<string, Promise<THREE.AnimationClip>>();

/**
 * Load a Heavy catalog clip. Prefer `bakedRel` / `bakedRelMixamo` (demon 1H/2H
 * packs, Bip001 or mixamorig rotation-only JSON under `/anims/baked/`).
 * @param skeleton Prefer `"bip001"` for grudge6 races, `"mixamo"` for Heavy/explorer.
 */
export function loadHeavyClip(
  clip: HeavyClip,
  skeleton: "mixamo" | "bip001" = "mixamo",
): Promise<THREE.AnimationClip> {
  const cacheKey = clip.bakedRel ? `${clip.key}#${skeleton}` : clip.key;
  const cached = clipCache.get(cacheKey);
  if (cached) return cached;

  if (clip.bakedRel) {
    const rel =
      skeleton === "bip001"
        ? clip.bakedRel
        : (clip.bakedRelMixamo ?? clip.bakedRel);
    const promise = loadBakedClip(rel).then((anim) => {
      anim.name = clip.key;
      const bound = clip.inPlace ? makeInPlace(anim) : anim;
      return clip.additive ? makeAdditiveOverlay(bound) : bound;
    });
    clipCache.set(cacheKey, promise);
    return promise;
  }

  const url = resolveAssetUrl(heavyClipUrl(clip));

  if (clip.format === "json") {
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw assetLoadError(url, new Error(`${res.status} ${res.statusText}`));
        return res.json() as Promise<THREE.AnimationClipJSON>;
      })
      .then((json) => {
        const anim = THREE.AnimationClip.parse(json);
        anim.name = clip.key;
        const bound = clip.inPlace ? makeInPlace(anim) : anim;
        return clip.additive ? makeAdditiveOverlay(bound) : bound;
      });
    clipCache.set(cacheKey, promise);
    return promise;
  }

  const promise = new Promise<THREE.AnimationClip>((resolve, reject) => {
    createFbxLoader().load(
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
        // The source rest comes from this clip FBX's own skeleton; the target
        // rest (mixamorigRest) is captured when a character loads.
        const bound = clip.retarget
          ? retargetRacClip(anim, captureSourceRest(fbx))
          : anim;
        if (clip.additive) resolve(makeAdditiveOverlay(bound));
        else resolve(clip.inPlace ? makeInPlace(bound) : bound);
      },
      undefined,
      (err) => reject(assetLoadError(url, err)),
    );
  });
  // A retarget clip needs the mixamorig rest; if no character has loaded yet
  // (rest not captured) don't poison the cache — let the next request, after a
  // character load, retarget correctly and cache that.
  if (!clip.retarget || mixamorigRest.size > 0) clipCache.set(clip.key, promise);
  return promise;
}
