import * as THREE from "three";
import { TGALoader } from "three/examples/jsm/loaders/TGALoader.js";

/**
 * Body-atlas texture loader.
 *
 * The viewer recolours skin/clothing by mutating the texture's raw RGBA bytes on
 * the CPU (see `applySkinTint` / `applyOverlayTint` in Scene.tsx), so the atlas
 * MUST be a CPU-readable `DataTexture` — the same shape TGALoader produces.
 *
 * Atlases are shipped as lossless `.webp` (converted from the original `.tga`
 * with THREE's own TGALoader — see `scripts/src/convert-textures-webp.ts`). Here
 * we decode the WebP through a 2D canvas and rebuild a `DataTexture` with the
 * SAME properties TGALoader yields (RGBA, UnsignedByte, `flipY=true`, linear
 * filter, no mipmaps, sRGB). CRITICAL: TGALoader returns `flipY: true` (three
 * src), so the atlas is uploaded vertically flipped; the WebP rows are written
 * in TGALoader's exact row order, so we must also set `flipY=true` or the
 * texture samples upside-down and every UV is wrong. The result is then
 * byte- and orientation-identical to the old `.tga` path, so the in-place tint
 * math is unchanged. `.tga` URLs still work as a fallback.
 */

function dataTextureFromImage(
  img: CanvasImageSource,
  width: number,
  height: number,
): THREE.DataTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("2D canvas context unavailable for texture decode");
  ctx.drawImage(img, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height); // row 0 = top, matches TGALoader
  const tex = new THREE.DataTexture(
    new Uint8Array(data.buffer.slice(0)),
    width,
    height,
    THREE.RGBAFormat,
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = true; // match TGALoader (three returns flipY:true); see file header
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Load a body-atlas texture as a mutable DataTexture.
 * `.tga` → TGALoader (legacy fallback); anything else → canvas-decoded WebP/PNG.
 * Both paths route through THREE.DefaultLoadingManager, so the configured asset
 * base (CDN) URL rewrite + THREE.Cache apply automatically.
 */
export function loadAtlasTexture(
  url: string,
  onLoad: (tex: THREE.Texture) => void,
  onError?: (err: unknown) => void,
): void {
  if (/\.tga$/i.test(url)) {
    new TGALoader().load(url, (t) => onLoad(t), undefined, (e) => onError?.(e));
    return;
  }

  const imgLoader = new THREE.ImageLoader();
  imgLoader.setCrossOrigin("anonymous"); // required for getImageData when served from a CDN origin
  imgLoader.load(
    url,
    (img) => {
      try {
        onLoad(dataTextureFromImage(img, img.naturalWidth, img.naturalHeight));
      } catch (e) {
        onError?.(e);
      }
    },
    undefined,
    (e) => onError?.(e),
  );
}
