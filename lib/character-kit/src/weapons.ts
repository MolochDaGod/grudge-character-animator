// ── Weapon catalog + mesh extractor (three-only) ─────────────────────────────
//
// First-party gun/throwable meshes for the arpg-game Heavy. The source assets
// are character FBX packs that ship the weapon as a named node alongside the
// body (e.g. the WW2 low-poly soldier carries a "Mauser 98" rifle + "Grenade").
// `loadWeaponMesh` pulls JUST that named mesh out, bakes its authored
// orientation/scale, normalizes it to a sane length in the Heavy's ~1.8u space,
// recenters it on the origin, and returns a standalone toon Mesh ready to parent
// to a hand bone.
//
// Seating a weapon in a hand (offset + grip point) is GPU-only verifiable, so
// the defaults below are starting values — the arpg-game tuner persists live
// overrides on top (the established "WebGL unverifiable in sandbox" pattern).

import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { assetLoadError, resolveAssetUrl } from "./assetBase";

// What a weapon IS, behaviourally — drives the shooter controller's stance,
// aim/fire/reload wiring, and ballistics. All kinds except `throwable` are
// firearms (aim + ammo): `pistol` is one-handed; `shotgun`/`rifle`/`sniper`/
// `rpg`/`bow` are two-handed long guns. `rpg`/`bow` arc a real projectile; the
// rest are instant hitscan. `throwable` arcs a grenade and never enters aim/fire.
export type WeaponKind =
  | "pistol"
  | "shotgun"
  | "rifle"
  | "sniper"
  | "rpg"
  | "bow"
  | "throwable";

// How a fired round travels to its target. `hitscan` resolves instantly along
// the aim ray (pistol/shotgun/rifle/sniper); `projectile` launches a body that
// arcs under gravity and resolves its hit on landing (rpg/bow).
export type Ballistics = "hitscan" | "projectile";

// Every firearm kind (i.e. not a throwable). Single source of truth shared by
// the rig (stance + fire wiring) and the HUD (reticle + ammo readout) so the
// two never drift on which kinds can shoot.
export function isFirearmKind(kind: WeaponKind): boolean {
  return kind !== "throwable";
}

// Locomotion/idle stance a firearm drives: the one-handed pistol pack, or the
// two-handed long-gun (rifle) pack used by every other firearm. Throwables have
// no firearm stance (the caller falls back to bare-hand locomotion).
export function weaponStance(kind: WeaponKind): "pistol" | "rifle" {
  return kind === "pistol" ? "pistol" : "rifle";
}

export interface WeaponDef {
  /** Stable id used by the tuner / persisted overrides. */
  id: string;
  label: string;
  /** Behavioural class — drives stance, aim/fire/reload, ballistics. */
  kind: WeaponKind;
  /**
   * Source file for the weapon geometry. Two formats are supported, picked by
   * extension:
   *   - `.fbx` → extract the single node named `meshName` (see below).
   *   - `.glb`/`.gltf` → load the WHOLE model (all submeshes), flatten + bake
   *     its authored transforms, and keep each submesh's textured material. Used
   *     for self-contained weapon GLBs (e.g. the flintlock pistol) where the gun
   *     is the entire scene rather than one node inside a character rig.
   */
  sourceUrl?: string;
  /** Node name to extract (FBX only) — matched case-insensitively as a substring. */
  meshName?: string;
  /** Optional texture to apply (else the source material's map, if any). */
  textureUrl?: string;
  /** Two-handed weapons drive support-hand grip IK; throwables don't. */
  twoHanded: boolean;
  /** Longest-axis target size in Heavy units (deterministic regardless of source scale). */
  normalizeLength: number;
  /** Default attach transform on the right hand (tunable + persisted at runtime). */
  attachPos: [number, number, number];
  /** Default attach rotation in DEGREES (X,Y,Z), tunable + persisted. */
  attachRotDeg: [number, number, number];
  /** Default uniform attach scale multiplier, tunable + persisted. */
  attachScale: number;
  /** Local-space point on the weapon the support hand grips (two-handed only). */
  foregrip: [number, number, number];
  /** Magazine capacity (firearms). Reload refills to this. */
  magSize?: number;
  /** Sustained fire cap in shots/second (firearms). */
  fireRate?: number;
  /**
   * How a round travels (firearms). `hitscan` resolves instantly along the aim
   * ray; `projectile` arcs a body under gravity (rpg/bow). Defaults to hitscan.
   */
  ballistics?: Ballistics;
  /**
   * Pellets fired per trigger pull (shotgun). Each pellet is an independent
   * hitscan ray jittered within `spreadDeg`. Defaults to 1 (single bullet).
   */
  pellets?: number;
  /**
   * Half-angle (degrees) of the random cone applied to each shot/pellet. 0 = a
   * pin-accurate shot (sniper); larger = a wider scatter (shotgun).
   */
  spreadDeg?: number;
  /**
   * Recoil multiplier on the base camera kick + weapon kickback. <1 is gentle
   * (bow), 1 is a rifle, >1 is a heavy punch (sniper/rpg). Defaults to 1.
   */
  recoilScale?: number;
  /**
   * Launch speed (Heavy units/s) for `projectile` weapons — how fast the rocket
   * /arrow leaves the muzzle. Faster = flatter arc. Ignored for hitscan.
   */
  projectileSpeed?: number;
  /**
   * Reload duration in seconds (firearms). Drives how long the reload one-shot
   * runs before the magazine refills. Single-shot black-powder guns load far
   * slower than a bolt/box-mag rifle, so this is per-weapon. Falls back to the
   * rig's default when unset.
   */
  reloadSeconds?: number;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: "mauser98",
    label: "Mauser 98",
    kind: "rifle",
    sourceUrl: "/assets/grudges/ww2/ww2-soldier.fbx",
    meshName: "Mauser",
    textureUrl: "/assets/grudges/ww2/weapon-texture.png",
    twoHanded: true,
    normalizeLength: 1.1,
    attachPos: [0.05, 0.02, 0.06],
    attachRotDeg: [0, 90, 0],
    attachScale: 1,
    foregrip: [0, 0, 0.3],
    magSize: 8,
    fireRate: 4,
    ballistics: "hitscan",
    spreadDeg: 0.4,
    recoilScale: 1,
    reloadSeconds: 2.4,
  },
  {
    // Long gun (rifle stance) reusing the Mauser mesh as a placeholder. Fires a
    // tight cluster of pellets per pull → devastating up close, scattered far.
    id: "shotgun",
    label: "Shotgun",
    kind: "shotgun",
    sourceUrl: "/assets/grudges/ww2/ww2-soldier.fbx",
    meshName: "Mauser",
    textureUrl: "/assets/grudges/ww2/weapon-texture.png",
    twoHanded: true,
    normalizeLength: 1.0,
    attachPos: [0.05, 0.02, 0.06],
    attachRotDeg: [0, 90, 0],
    attachScale: 1,
    foregrip: [0, 0, 0.28],
    magSize: 6,
    fireRate: 1.2,
    ballistics: "hitscan",
    pellets: 8,
    spreadDeg: 4.5,
    recoilScale: 1.7,
    reloadSeconds: 3,
  },
  {
    // Bolt-action precision rifle (rifle stance, Mauser placeholder): one slow,
    // pin-accurate, hard-hitting shot at a time.
    id: "sniper",
    label: "Sniper",
    kind: "sniper",
    sourceUrl: "/assets/grudges/ww2/ww2-soldier.fbx",
    meshName: "Mauser",
    textureUrl: "/assets/grudges/ww2/weapon-texture.png",
    twoHanded: true,
    normalizeLength: 1.3,
    attachPos: [0.05, 0.02, 0.06],
    attachRotDeg: [0, 90, 0],
    attachScale: 1,
    foregrip: [0, 0, 0.34],
    magSize: 5,
    fireRate: 0.8,
    ballistics: "hitscan",
    spreadDeg: 0,
    recoilScale: 2.4,
    reloadSeconds: 3.2,
  },
  {
    // Rocket launcher (rifle stance, Mauser placeholder): a single slow rocket
    // that arcs to its target and detonates with a heavy kick.
    id: "rpg",
    label: "RPG",
    kind: "rpg",
    sourceUrl: "/assets/grudges/ww2/ww2-soldier.fbx",
    meshName: "Mauser",
    textureUrl: "/assets/grudges/ww2/weapon-texture.png",
    twoHanded: true,
    normalizeLength: 1.4,
    attachPos: [0.05, 0.04, 0.06],
    attachRotDeg: [0, 90, 0],
    attachScale: 1,
    foregrip: [0, 0, 0.32],
    magSize: 1,
    fireRate: 0.6,
    ballistics: "projectile",
    spreadDeg: 0.6,
    recoilScale: 3,
    projectileSpeed: 26,
    reloadSeconds: 4,
  },
  {
    // Bow (rifle stance, Mauser placeholder): nock one arrow that arcs sharply
    // under gravity; gentle recoil but demands lead + elevation.
    id: "bow",
    label: "Bow",
    kind: "bow",
    sourceUrl: "/assets/grudges/ww2/ww2-soldier.fbx",
    meshName: "Mauser",
    textureUrl: "/assets/grudges/ww2/weapon-texture.png",
    twoHanded: true,
    normalizeLength: 1.1,
    attachPos: [0.05, 0.02, 0.06],
    attachRotDeg: [0, 90, 0],
    attachScale: 1,
    foregrip: [0, 0, 0.3],
    magSize: 1,
    fireRate: 1.3,
    ballistics: "projectile",
    spreadDeg: 0.4,
    recoilScale: 0.4,
    projectileSpeed: 42,
    reloadSeconds: 1.4,
  },
  {
    id: "pistol",
    label: "Flintlock Pistol",
    kind: "pistol",
    sourceUrl: "/assets/grudges/weapons/flintlock-pistol.glb",
    twoHanded: false,
    normalizeLength: 0.34,
    // The GLB's barrel runs along +X (muzzle) and its grip drops to the rear-
    // bottom (weapon-local ~[-0.125,-0.046,0] after the normalize+recenter in
    // buildWeaponFromGlb). Since the model recenters on its bbox center (the
    // middle of the barrel), this attachPos = -Ry(90)·grip seats the *grip*
    // — not the barrel — at the right-hand bone. Final palm nudge is GPU-only,
    // so the runtime tuner persists the last word on top of this.
    attachPos: [0.0, 0.05, -0.12],
    attachRotDeg: [0, 90, 0],
    attachScale: 1,
    foregrip: [0, 0, 0],
    // Single-shot black-powder weapon: one ball loaded, then a slow reload. The
    // fireRate cap is academic at magSize 1 (the gun is empty after one shot),
    // but kept slow for completeness. Reload is far longer than the rifle to
    // reflect the muzzle-loading drill (powder, ball, ram, prime).
    magSize: 1,
    fireRate: 1,
    ballistics: "hitscan",
    spreadDeg: 1,
    recoilScale: 1.3,
    reloadSeconds: 4.5,
  },
  {
    id: "grenade",
    label: "Grenade",
    kind: "throwable",
    sourceUrl: "/assets/grudges/ww2/ww2-soldier.fbx",
    meshName: "Grenade",
    textureUrl: "/assets/grudges/ww2/weapon-texture.png",
    twoHanded: false,
    normalizeLength: 0.16,
    attachPos: [0.04, 0.0, 0.04],
    attachRotDeg: [0, 0, 0],
    attachScale: 1,
    foregrip: [0, 0, 0],
  },
];

export const WEAPONS_BY_ID: Record<string, WeaponDef> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w]),
);

const sourceCache = new Map<string, Promise<THREE.Group>>();

function loadSourceFbx(resolvedUrl: string): Promise<THREE.Group> {
  const cached = sourceCache.get(resolvedUrl);
  if (cached) return cached;
  const promise = new Promise<THREE.Group>((resolve, reject) => {
    new FBXLoader().load(
      resolvedUrl,
      (fbx) => resolve(fbx),
      undefined,
      (err) => reject(assetLoadError(resolvedUrl, err)),
    );
  });
  sourceCache.set(resolvedUrl, promise);
  return promise;
}

// GLB source scenes are cached (never mutated/disposed) — each `loadWeaponMesh`
// call clones geometry + builds fresh materials/maps off this, mirroring the FBX
// path, so `disposeWeaponMesh` can free a returned weapon without touching the
// shared cache.
const glbCache = new Map<string, Promise<THREE.Object3D>>();

function loadSourceGlb(resolvedUrl: string): Promise<THREE.Object3D> {
  const cached = glbCache.get(resolvedUrl);
  if (cached) return cached;
  const promise = new Promise<THREE.Object3D>((resolve, reject) => {
    new GLTFLoader().load(
      resolvedUrl,
      (gltf) => resolve(gltf.scene),
      undefined,
      (err) => reject(assetLoadError(resolvedUrl, err)),
    );
  });
  glbCache.set(resolvedUrl, promise);
  return promise;
}

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();
const _box = new THREE.Box3();

// Convert a source material (PBR from GLTF/FBX) to the flat toon Phong the rest
// of the codebase uses, keeping its base-colour map. The map is CLONED so the
// returned weapon owns it and `disposeWeaponMesh` can free it without touching
// the cached source scene's texture. A faint specular gives metal blades/barrels
// a glint under the rig key light, matching the character body's Phong sheen.
function toonWeaponMaterial(src: THREE.Material | undefined): THREE.MeshPhongMaterial {
  const std = src as THREE.MeshStandardMaterial | undefined;
  let map: THREE.Texture | null = null;
  if (std?.map) {
    map = std.map.clone();
    map.anisotropy = 8;
    map.needsUpdate = true;
  }
  return new THREE.MeshPhongMaterial({
    map: map ?? undefined,
    color: 0xffffff,
    specular: 0x2a3038,
    shininess: 24,
    transparent: std?.transparent ?? false,
    opacity: std?.opacity ?? 1,
  });
}

/**
 * Build a standalone weapon Group from a whole GLB scene: flatten every submesh
 * (baking its world transform into a cloned geometry), keep each one's textured
 * material (converted to flat toon Phong), then normalize the combined model
 * to `def.normalizeLength` along its longest axis and recenter on the origin so
 * attach offsets pivot sanely. Returns a flat Group of textured Meshes.
 */
function buildWeaponFromGlb(scene: THREE.Object3D, def: WeaponDef): THREE.Group {
  scene.updateWorldMatrix(true, true);

  const parts: { geom: THREE.BufferGeometry; mat: THREE.MeshPhongMaterial }[] = [];
  _box.makeEmpty();
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry) return;
    m.updateWorldMatrix(true, false);
    const geom = m.geometry.clone();
    geom.applyMatrix4(m.matrixWorld); // bake authored transform → scene space
    const srcMat = Array.isArray(m.material) ? m.material[0] : m.material;
    parts.push({ geom, mat: toonWeaponMaterial(srcMat) });
    geom.computeBoundingBox();
    if (geom.boundingBox) _box.union(geom.boundingBox);
  });

  if (parts.length === 0) {
    throw new Error(`[weapons] GLB "${def.sourceUrl}" contained no meshes`);
  }

  // Normalize longest axis → deterministic size in Heavy units; recenter on the
  // combined bbox so the gun pivots on its own center.
  _box.getSize(_size);
  _box.getCenter(_center);
  const longest = Math.max(_size.x, _size.y, _size.z) || 1;
  const norm = def.normalizeLength / longest;

  const group = new THREE.Group();
  for (const { geom, mat } of parts) {
    geom.translate(-_center.x, -_center.y, -_center.z);
    geom.scale(norm, norm, norm);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    group.add(mesh);
  }
  group.name = `weapon:${def.id}`;
  return group;
}

/**
 * Extract `def.meshName` from its source FBX and return a standalone toon Mesh,
 * normalized to `def.normalizeLength` along its longest axis and centered on the
 * origin. Throws a loud, named error listing available meshes if not found.
 */
export async function loadWeaponMesh(def: WeaponDef): Promise<THREE.Object3D> {
  if (!def.sourceUrl) {
    throw new Error(`[weapons] "${def.id}" has no sourceUrl`);
  }
  const resolved = resolveAssetUrl(def.sourceUrl);

  // GLB/GLTF: load the whole model (all submeshes) and flatten it into a single
  // normalized, origin-centered toon Group.
  if (/\.(glb|gltf)$/i.test(def.sourceUrl)) {
    const scene = await loadSourceGlb(resolved);
    return buildWeaponFromGlb(scene, def);
  }

  // FBX: extract a single named node.
  if (!def.meshName) {
    throw new Error(`[weapons] FBX weapon "${def.id}" needs a meshName`);
  }
  const fbx = await loadSourceFbx(resolved);
  fbx.updateWorldMatrix(true, true);

  const want = def.meshName.toLowerCase();
  let src: THREE.Mesh | undefined;
  const all: string[] = [];
  fbx.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      all.push(o.name);
      if (!src && o.name.toLowerCase().includes(want)) src = m;
    }
  });
  if (!src) {
    throw new Error(
      `[weapons] mesh "${def.meshName}" not found in ${def.sourceUrl}. ` +
        `Available meshes: ${all.join(", ") || "(none)"}`,
    );
  }

  // Bake the source node's authored world rotation + scale (drop translation) so
  // the weapon keeps its modeled orientation/proportions independent of where it
  // sat in the source rig.
  src.updateWorldMatrix(true, false);
  src.matrixWorld.decompose(_pos, _quat, _scl);
  const geom = src.geometry.clone();
  geom.applyMatrix4(new THREE.Matrix4().compose(_pos.set(0, 0, 0), _quat, _scl));

  // Normalize longest axis → deterministic size in Heavy units.
  geom.computeBoundingBox();
  geom.boundingBox!.getSize(_size);
  const longest = Math.max(_size.x, _size.y, _size.z) || 1;
  const norm = def.normalizeLength / longest;
  geom.scale(norm, norm, norm);

  // Recenter on origin so attach offsets pivot sanely.
  geom.computeBoundingBox();
  geom.boundingBox!.getCenter(_center);
  geom.translate(-_center.x, -_center.y, -_center.z);

  // Material: explicit texture if provided, else reuse the source map.
  let map: THREE.Texture | null = null;
  if (def.textureUrl) {
    map = new THREE.TextureLoader().load(resolveAssetUrl(def.textureUrl));
    map.colorSpace = THREE.SRGBColorSpace;
  } else {
    const mat = Array.isArray(src.material) ? src.material[0] : src.material;
    const srcMap = (mat as THREE.MeshStandardMaterial | undefined)?.map ?? null;
    // Clone so each weapon mesh owns its texture — disposeWeaponMesh can then
    // free it without touching the shared FBX source's cached material/texture.
    if (srcMap) {
      map = srcMap.clone();
      map.anisotropy = 8;
      map.needsUpdate = true;
    }
  }

  const mesh = new THREE.Mesh(
    geom,
    new THREE.MeshPhongMaterial({
      map: map ?? undefined,
      color: 0xffffff,
      specular: 0x2a3038,
      shininess: 24,
    }),
  );
  mesh.name = `weapon:${def.id}`;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Fully release a weapon's GPU resources — every geometry, material, and texture
 * map under it (the GLB path returns a multi-mesh Group, the FBX path a single
 * Mesh, so this traverses). `loadWeaponMesh` clones geometry and creates fresh
 * materials + textures per call, so each returned object owns its resources and
 * must be disposed when removed — the shared FBX/GLB source caches are never
 * touched.
 */
export function disposeWeaponMesh(obj: THREE.Object3D): void {
  obj.removeFromParent();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const lm = mat as THREE.MeshPhongMaterial;
      lm?.map?.dispose();
      lm?.dispose();
    }
  });
}
