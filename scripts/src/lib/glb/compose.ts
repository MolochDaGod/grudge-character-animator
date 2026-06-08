// Headless character composition for GLB baking.
//
// Reuses the EXACT runtime composition path from `@workspace/character-kit`
// (unify skeletons -> normalize/auto-fit -> gear-preset mesh visibility) so a
// baked GLB matches what the lab/game render. Runs `three` headless in Node the
// same way `bake-anims.mjs` does: stub the texture/image loaders (we only need
// scene-graph geometry + skeletons; the body atlas is attached later by
// gltf-transform) and parse FBX straight from a file buffer.
import * as THREE from "three";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { readFileSync } from "node:fs";
import {
  RACE_ASSETS,
  applyGearPreset,
  normalizeCharacterGroup,
  toRotationOnlyClip,
  type RaceId,
} from "@workspace/character-kit";
import { publicPath } from "./paths";

let stubbed = false;
// Headless node: stub texture/image loading so FBXLoader never tries to fetch a
// texture (there is no DOM/network). Matches tools/bake-anims.mjs.
export function installHeadlessStubs(): void {
  if (stubbed) return;
  (THREE.TextureLoader.prototype as unknown as { load: () => THREE.Texture }).load = () =>
    new THREE.Texture();
  (THREE.ImageLoader.prototype as unknown as { load: () => object }).load = () => ({});
  stubbed = true;
}

/** Material name carried into the GLB so the texture-attach step can find it. */
export const EXPORT_MATERIAL_NAME = "body_atlas";

export interface ComposedCharacter {
  group: THREE.Group;
  skeleton: THREE.Skeleton | null;
}

/** Parse a race's customizable character FBX from disk into a THREE.Group. */
export function loadRaceFbx(race: RaceId): THREE.Group {
  installHeadlessStubs();
  const buf = readFileSync(publicPath(RACE_ASSETS[race].modelUrl));
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
  return new FBXLoader().parse(ab, "") as unknown as THREE.Group;
}

/**
 * Compose a posed, normalized character with only `visibleMeshes` shown. Every
 * mesh is assigned ONE shared flat material (white, no map) — GLTFExporter can
 * then run with no canvas/DOM (textures are added later via gltf-transform).
 * Pass `visibleMeshes: null` to keep the full parts catalog (e.g. gear-part
 * export decides visibility per file).
 */
export function composeCharacter(
  race: RaceId,
  visibleMeshes: string[] | null,
): ComposedCharacter {
  const group = loadRaceFbx(race);
  const skeleton = normalizeCharacterGroup(group);
  // FBX scenes carry lights/cameras GLTFExporter can't represent (it warns and
  // skips them). Drop them so the export is clean and noise-free.
  const junk: THREE.Object3D[] = [];
  group.traverse((n) => {
    if ((n as THREE.Light).isLight || (n as THREE.Camera).isCamera) junk.push(n);
  });
  for (const n of junk) n.parent?.remove(n);
  if (visibleMeshes) applyGearPreset(group, visibleMeshes);
  const material = new THREE.MeshStandardMaterial({
    name: EXPORT_MATERIAL_NAME,
    color: 0xffffff,
    metalness: 0,
    roughness: 1,
  });
  group.traverse((n) => {
    if (n instanceof THREE.Mesh || n instanceof THREE.SkinnedMesh) n.material = material;
  });
  return { group, skeleton };
}

/** Load a baked Bip001 clip JSON from disk as a rotation-only AnimationClip. */
export function loadBakedClipFromDisk(rel: string, name?: string): THREE.AnimationClip {
  const json = JSON.parse(readFileSync(publicPath(`/anims/baked/${rel}.json`), "utf8"));
  const clip = toRotationOnlyClip(THREE.AnimationClip.parse(json));
  if (name) clip.name = name;
  return clip;
}
