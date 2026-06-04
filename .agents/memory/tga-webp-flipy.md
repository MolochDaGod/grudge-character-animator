---
name: TGALoader flipY / TGA→WebP atlas equivalence
description: Why a DataTexture that replaces TGALoader output (e.g. WebP via canvas) MUST set flipY=true, and how to keep CPU tint math byte-identical.
---

# TGALoader returns `flipY: true`

three's `TGALoader` (it extends `DataTextureLoader`) returns a texData object with
`flipY: true` (see `three/examples/jsm/loaders/TGALoader.js`, the final `return {
... flipY: true }`). So the resulting `DataTexture` is uploaded to the GPU
**vertically flipped**. Do NOT assume "DataTexture default flipY=false" — the
loader overrides it.

**Why this matters:** the character-viewer recolours skin/clothing by mutating the
atlas's raw RGBA bytes on the CPU (`applySkinTint` / `applyOverlayTint` in
`Scene.tsx` read/write `tex.image.data`), so the atlas must stay a CPU-readable
`DataTexture`. When we shipped the atlases as lossless WebP and rebuilt the
DataTexture from a 2D-canvas `getImageData`, setting `flipY=false` made every
texture sample upside-down → "textures way off" (UVs map to wrong rows). The
symptom is geometry-correct but vertically mirrored texturing, NOT colour errors.

## How to apply

To make a replacement DataTexture **byte- and orientation-identical** to the old
TGALoader one:
- Encode the WebP from TGALoader's *exact* decoded `data` (RGBA, same row order) —
  `scripts/src/convert-textures-webp.ts` uses `new TGALoader().parse(buf)` then
  sharp `{ lossless: true }`. Lossless keeps per-pixel HSL skin detection exact.
- On load, rebuild with `RGBAFormat`, `SRGBColorSpace`, `LinearFilter`,
  `generateMipmaps=false`, and **`flipY = true`** (`src/config/textureLoader.ts`).
- `flipY` is a GPU-upload hint only; it does NOT change `tex.image.data`, so the
  in-place CPU tint math is unaffected either way. The data bytes are what must
  match; the flipY flag is what fixes orientation.

**Sandbox caveat:** the Replit screenshot environment has no GPU — WebGLRenderer
fails with "A WebGL context could not be created". So texture render correctness
is NOT verifiable here; it must be eyeballed on real hardware. Console-clean +
provable byte/flipY equivalence is the best in-sandbox signal.

Lossless effort: sharp WebP `effort:5` is very slow (minutes/file on 4k atlases);
`effort:3` is ~3-5s/file with near-identical size. Use 3.
