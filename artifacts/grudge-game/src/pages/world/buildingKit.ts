// buildingKit — catalog + loader + MATERIAL SEAM for the modular building kit.
//
// The 20 supplied GLBs are clean 1×1×1 grid modules (origin centered on X/Z, base
// at y=0) served from the normal asset pipeline at `/assets/world/<id>.glb`
// (character-viewer/public + R2). They reference EXTERNAL textures via relative
// uri (e.g. `Textures/cobblestone.png`) that are NOT shipped yet — those 404 and
// render white. Until the kit atlas lands we silence those fetches and tint each
// piece by its source material name, so the world reads sensibly untextured.
//
// SINGLE MATERIAL/TEXTURE SEAM: `applyKitMaterials` is the one place that decides
// a piece's surface. To drop in the real kit atlas later, change ONLY this file:
// either place the PNGs at `/assets/world/Textures/` and remove the URL stub, or
// load the atlas here and assign it per material name. Nothing else in /world
// touches kit surfacing.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { resolveAssetUrl } from "@workspace/character-kit";

export type KitType = "floor" | "wall" | "roof" | "ladder" | "water" | "structure";

export type KitPieceId =
  | "floor"
  | "floor-flat"
  | "floor-stairs"
  | "floor-steps"
  | "wood-floor-half"
  | "ladder"
  | "roof"
  | "roof-corner"
  | "roof-edge"
  | "structure-pole"
  | "structure-wall"
  | "structure-wall-cross"
  | "wall"
  | "wall-detail"
  | "wall-door"
  | "wall-fortified-door"
  | "wall-fortified-gate"
  | "wall-fortified-half"
  | "wall-low"
  | "water";

export const KIT_PIECES: Record<KitPieceId, { type: KitType }> = {
  floor: { type: "floor" },
  "floor-flat": { type: "floor" },
  "floor-stairs": { type: "floor" },
  "floor-steps": { type: "floor" },
  "wood-floor-half": { type: "floor" },
  ladder: { type: "ladder" },
  roof: { type: "roof" },
  "roof-corner": { type: "roof" },
  "roof-edge": { type: "roof" },
  "structure-pole": { type: "structure" },
  "structure-wall": { type: "structure" },
  "structure-wall-cross": { type: "structure" },
  wall: { type: "wall" },
  "wall-detail": { type: "wall" },
  "wall-door": { type: "wall" },
  "wall-fortified-door": { type: "wall" },
  "wall-fortified-gate": { type: "wall" },
  "wall-fortified-half": { type: "wall" },
  "wall-low": { type: "wall" },
  water: { type: "water" },
};

export const KIT_PIECE_IDS = Object.keys(KIT_PIECES) as KitPieceId[];

/** Asset URL for a kit piece, honoring the configured asset base (R2 by default). */
export function kitPieceUrl(id: KitPieceId): string {
  return resolveAssetUrl(`/assets/world/${id}.glb`);
}

// ── Texture-fetch stub ───────────────────────────────────────────────────────
// 1×1 transparent PNG. The kit GLBs point at `Textures/*.png` files that aren't
// shipped yet; rewriting those requests to this data URI avoids a wall of 404s
// during load. applyKitMaterials replaces the materials wholesale anyway.
const BLANK_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMBAQAY3Y2wAAAAAElFTkSuQmCC";

const manager = new THREE.LoadingManager();
manager.setURLModifier((url) => (/\/Textures\//i.test(url) ? BLANK_PNG : url));
const loader = new GLTFLoader(manager);

// ── Material seam ────────────────────────────────────────────────────────────
// Untextured palette keyed by the GLB's source material name. Tuned to a muted
// dark-fantasy stone/wood look that reads well under the world's cool lighting.
const KIT_PALETTE: Record<string, { color: number; opacity?: number; rough?: number }> = {
  bricks: { color: 0x9a8e79 },
  stones: { color: 0x8c8983 },
  cobblestone: { color: 0x8c8983 },
  planks: { color: 0x7c5230 },
  wood: { color: 0x7c5230 },
  roof: { color: 0x6f3a33 },
  water: { color: 0x3f72a4, opacity: 0.72, rough: 0.25 },
  details: { color: 0x57514b },
};
const DEFAULT_PALETTE = { color: 0x8a857d };

// Shared, cached materials keyed by source-material name. Every clone reuses the
// same instance, so they must NEVER be disposed on unmount (detach only — same
// rule as the shared-GLB-clone trap).
const matCache = new Map<string, THREE.Material>();

function kitMaterial(name: string): THREE.Material {
  const key = name.toLowerCase();
  let mat = matCache.get(key);
  if (mat) return mat;
  const p = KIT_PALETTE[key] ?? DEFAULT_PALETTE;
  const transparent = p.opacity != null && p.opacity < 1;
  mat = new THREE.MeshStandardMaterial({
    color: p.color,
    roughness: p.rough ?? 0.95,
    metalness: 0,
    transparent,
    opacity: p.opacity ?? 1,
  });
  matCache.set(key, mat);
  return mat;
}

/**
 * THE material/texture seam. Assigns each mesh a shared kit material chosen by
 * its original GLB material name. Swap the body of this function to apply the
 * real kit atlas later — no other /world code needs to change.
 */
export function applyKitMaterials(root: THREE.Object3D): void {
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const src = mesh.material;
    const name = Array.isArray(src) ? src[0]?.name ?? "" : src?.name ?? "";
    mesh.material = kitMaterial(name);
  });
}

// ── Loader (module-cached) ───────────────────────────────────────────────────
// Each piece loads once; placements clone the cached scene (clone shares geometry
// + materials by reference). On unmount, detach the clone — never dispose, or the
// shared cache is corrupted for every later placement.
const sceneCache = new Map<KitPieceId, Promise<THREE.Group>>();

export function loadKitScene(id: KitPieceId): Promise<THREE.Group> {
  let p = sceneCache.get(id);
  if (p) return p;
  p = loader.loadAsync(kitPieceUrl(id)).then((gltf) => gltf.scene);
  // Drop a failed load so a retry can re-fetch instead of caching the rejection.
  p.catch(() => sceneCache.delete(id));
  sceneCache.set(id, p);
  return p;
}

/** Resolve a freshly cloned, kit-material'd instance ready to mount. */
export async function instantiateKitPiece(id: KitPieceId): Promise<THREE.Group> {
  const scene = await loadKitScene(id);
  const clone = scene.clone(true);
  applyKitMaterials(clone);
  return clone;
}
