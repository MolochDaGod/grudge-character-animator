// Cartoon (cel) shading for the worge animal forms. The form GLBs ship realistic
// PBR materials (MeshStandardMaterial from GLTFLoader); this re-skins them into a
// flat, banded MeshToonMaterial — keeping each model's own baked texture (`map`)
// but rendering it cartoon-style to match the GRUDGE flat/toon art direction.
//
// LOCKSTEP DUPLICATE of artifacts/grudge-game/src/pages/world/formToon.ts — the
// lab tunes these dials live (persisted); the game consumes DEFAULT_TOON. Keep
// the two files identical (edit both).
import * as THREE from "three";

export interface ToonSettings {
  /** Master toggle — false restores each mesh's original PBR material. */
  enabled: boolean;
  /** Number of flat shading bands (2 = hard cel, 5 = soft). */
  bands: number;
  /** Multiplies the base colour so the toon can be brightened/darkened. */
  brightness: number;
  /** Colour saturation of the sampled texture (1 = unchanged, >1 = pop). */
  saturation: number;
}

export const DEFAULT_TOON: ToonSettings = {
  enabled: true,
  bands: 3,
  brightness: 1.05,
  saturation: 1.3,
};

export function clampToon(s: ToonSettings): ToonSettings {
  return {
    enabled: !!s.enabled,
    bands: Math.max(2, Math.min(6, Math.round(s.bands))),
    brightness: Math.max(0.4, Math.min(2, s.brightness)),
    saturation: Math.max(0, Math.min(3, s.saturation)),
  };
}

// ── Stepped gradient ramp (the cel banding), cached per band-count ───────────
const gradientCache = new Map<number, THREE.DataTexture>();
function gradientMap(bands: number): THREE.DataTexture {
  const b = Math.max(2, Math.min(6, Math.round(bands)));
  const cached = gradientCache.get(b);
  if (cached) return cached;
  const data = new Uint8Array(b);
  for (let i = 0; i < b; i++) data[i] = Math.round((i / (b - 1)) * 255);
  const tex = new THREE.DataTexture(data, b, 1, THREE.RedFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  gradientCache.set(b, tex);
  return tex;
}

// Saturation tweak injected into the toon fragment shader (works for skinned and
// static meshes alike; no recompile needed per value since it's baked at build).
function buildToon(
  src: THREE.Material,
  s: ToonSettings,
  created: THREE.Material[],
): THREE.MeshToonMaterial {
  const std = src as THREE.MeshStandardMaterial;
  const base = std.color ? std.color.clone() : new THREE.Color(0xffffff);
  const toon = new THREE.MeshToonMaterial({
    map: std.map ?? null,
    gradientMap: gradientMap(s.bands),
    transparent: std.transparent ?? false,
    opacity: std.opacity ?? 1,
    alphaMap: std.alphaMap ?? null,
    alphaTest: std.alphaTest ?? 0,
    side: std.side ?? THREE.FrontSide,
    normalMap: std.normalMap ?? null,
  });
  toon.color.copy(base).multiplyScalar(s.brightness);
  toon.vertexColors = std.vertexColors ?? false;
  toon.name = std.name;

  const sat = Math.max(0, Math.min(3, s.saturation));
  if (Math.abs(sat - 1) > 1e-3) {
    const satStr = sat.toFixed(4);
    toon.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
{
  float _l = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb = mix(vec3(_l), diffuseColor.rgb, ${satStr});
}`,
      );
    };
    toon.customProgramCacheKey = () => `formToon-sat-${satStr}`;
  }

  created.push(toon);
  return toon;
}

/**
 * Re-skin every mesh under `root` into cel-shaded toon materials (or restore the
 * originals when `s.enabled` is false). The first call stashes each mesh's
 * original material on `userData.__origMat` (a shared GLB-cache instance — never
 * mutated or disposed here) so toon materials are always rebuilt from the source,
 * never compounded. Returns the freshly-created toon materials; the CALLER owns
 * them and must `.dispose()` them before re-applying and on unmount (disposing a
 * material does not dispose its shared `map`/gradient textures).
 */
export function applyToonMaterials(
  root: THREE.Object3D,
  settings: ToonSettings,
): THREE.Material[] {
  const s = clampToon(settings);
  const created: THREE.Material[] = [];
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.userData.__origMat === undefined) {
      mesh.userData.__origMat = mesh.material;
    }
    const orig = mesh.userData.__origMat as THREE.Material | THREE.Material[];
    if (!s.enabled) {
      mesh.material = orig;
      return;
    }
    if (Array.isArray(orig)) {
      mesh.material = orig.map((m) => buildToon(m, s, created));
    } else {
      mesh.material = buildToon(orig, s, created);
    }
  });
  return created;
}

/** Bind a race albedo onto every mesh that already has a map (iguana pack). */
export function applyFormAlbedoMap(root: THREE.Object3D, map: THREE.Texture): void {
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;
  map.needsUpdate = true;
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (!m || !("map" in m)) continue;
      const mat = m as THREE.MeshToonMaterial;
      mat.map = map;
      mat.needsUpdate = true;
    }
  });
}

/** Multiply the live (toon) materials by a race style hex. Call after applyToonMaterials. */
export function applyFormRaceTint(root: THREE.Object3D, hex: string): void {
  const tint = new THREE.Color(hex);
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      if (m && "color" in m && (m as THREE.MeshToonMaterial).color) {
        (m as THREE.MeshToonMaterial).color.multiply(tint);
      }
    }
  });
}
