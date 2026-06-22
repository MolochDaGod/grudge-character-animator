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
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { assetLoadError, resolveAssetUrl } from "./assetBase";

// What a weapon IS, behaviourally — drives the shooter controller's stance,
// aim/fire/reload wiring, and ballistics. `rifle`/`pistol` are firearms (aim +
// hitscan + ammo); `throwable` arcs a projectile and never enters aim/fire.
export type WeaponKind = "rifle" | "pistol" | "throwable";

export interface WeaponDef {
  /** Stable id used by the tuner / persisted overrides. */
  id: string;
  label: string;
  /** Behavioural class — drives stance, aim/fire/reload, ballistics. */
  kind: WeaponKind;
  /**
   * FBX (or GLB-via-FBXLoader) containing the weapon node. Omitted for
   * procedurally-built weapons (see `build`).
   */
  sourceUrl?: string;
  /** Node name to extract — matched case-insensitively as a substring. */
  meshName?: string;
  /**
   * Procedural mesh builder — when present, `loadWeaponMesh` returns this instead
   * of extracting from an FBX. Used for guns with no source art in the repo (the
   * pistol), keeping them genuine, character-agnostic, low-poly toon meshes.
   */
  build?: () => THREE.Mesh;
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
}

// A small low-poly toon pistol built from primitives — no pistol art ships in the
// repo, so this keeps the second gun genuine (and character-agnostic) rather than
// shrinking the rifle. Returns a single merged-geometry Mesh so disposeWeaponMesh
// frees it like any extracted weapon.
function buildPistol(): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const push = (
    g: THREE.BufferGeometry,
    rotX: number,
    tx: number,
    ty: number,
    tz: number,
  ) => {
    if (rotX) g.rotateX(rotX);
    g.translate(tx, ty, tz);
    parts.push(g);
  };
  // slide/receiver, barrel, grip (angled), trigger guard nub
  push(new THREE.BoxGeometry(0.05, 0.07, 0.24), 0, 0, 0.03, 0.04);
  push(new THREE.BoxGeometry(0.035, 0.035, 0.14), 0, 0, 0.035, 0.18);
  push(new THREE.BoxGeometry(0.05, 0.17, 0.06), 0.36, 0, -0.08, -0.05);
  push(new THREE.BoxGeometry(0.02, 0.045, 0.02), 0, 0, -0.02, 0.0);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) throw new Error("[weapons] failed to build pistol geometry");
  merged.computeBoundingBox();
  merged.boundingBox!.getCenter(_center);
  merged.translate(-_center.x, -_center.y, -_center.z);
  merged.computeVertexNormals();

  const mesh = new THREE.Mesh(
    merged,
    new THREE.MeshLambertMaterial({ color: 0x2b2f36 }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return mesh;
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
  },
  {
    id: "pistol",
    label: "Pistol",
    kind: "pistol",
    twoHanded: false,
    build: buildPistol,
    normalizeLength: 0.3,
    attachPos: [0.04, 0.0, 0.05],
    attachRotDeg: [0, 90, 0],
    attachScale: 1,
    foregrip: [0, 0, 0],
    magSize: 12,
    fireRate: 6,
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

const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scl = new THREE.Vector3();
const _center = new THREE.Vector3();
const _size = new THREE.Vector3();

/**
 * Extract `def.meshName` from its source FBX and return a standalone toon Mesh,
 * normalized to `def.normalizeLength` along its longest axis and centered on the
 * origin. Throws a loud, named error listing available meshes if not found.
 */
export async function loadWeaponMesh(def: WeaponDef): Promise<THREE.Mesh> {
  // Procedural weapons (e.g. the pistol) build a fresh mesh — no FBX extraction.
  if (def.build) {
    const mesh = def.build();
    mesh.name = `weapon:${def.id}`;
    return mesh;
  }
  if (!def.sourceUrl || !def.meshName) {
    throw new Error(
      `[weapons] "${def.id}" has neither a build() nor sourceUrl+meshName`,
    );
  }
  const fbx = await loadSourceFbx(resolveAssetUrl(def.sourceUrl));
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
      map.needsUpdate = true;
    }
  }

  const mesh = new THREE.Mesh(
    geom,
    new THREE.MeshLambertMaterial({ map: map ?? undefined, color: 0xffffff }),
  );
  mesh.name = `weapon:${def.id}`;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Fully release a weapon mesh's GPU resources (geometry + material(s) + every
 * texture map on them). `loadWeaponMesh` clones geometry and creates a fresh
 * material + texture per call, so each returned mesh owns its resources and must
 * be disposed when removed — the FBX source cache is never touched.
 */
export function disposeWeaponMesh(mesh: THREE.Mesh): void {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const mat of mats) {
    const m = mat as THREE.MeshLambertMaterial;
    m.map?.dispose();
    m.dispose();
  }
}
