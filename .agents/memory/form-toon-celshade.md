---
name: Worge form cartoon (cel) shading + per-form fit
description: How the animal-form toon re-skin and tunable fit work, and the shared-GLB-cache disposal trap they must respect.
---

The worge animal forms ship realistic PBR materials (MeshStandardMaterial from
GLTFLoader; Fatalis is already toon). They are re-skinned to `MeshToonMaterial`
(keeping each model's baked `map`) by a lockstep-duplicated `formToon.ts` in BOTH
`character-viewer/src/utils/` and `grudge-game/src/pages/world/` (leaf artifacts
can't import each other — edit both identically).

**Disposal trap (the reason this is delicate):** forms are served from a shared
GLB/FBX module cache and cloned per-mount via SkeletonUtils — clones SHARE the
cache's geometry + materials. So `applyToonMaterials` must:
- stash the ORIGINAL material on `mesh.userData.__origMat` on first call and always
  rebuild the toon from that source (never compound toon-on-toon), and
- return only the freshly-created toon materials; the CALLER disposes ONLY those on
  re-apply and unmount. NEVER dispose `__origMat` (it belongs to the shared cache).
  Disposing a material does not dispose its shared `map`/gradient textures.

**Why:** disposing cache materials (or the texture) corrupts every other clone of
that form and later mounts. The cel gradient ramp is a `DataTexture` cached by band
count; saturation is an `onBeforeCompile` fragment inject after `#include
<map_fragment>` with a matching `customProgramCacheKey`.

**Tunability:** the lab persists `formToon` (enabled/bands/brightness/saturation,
global) and per-form `formFit` (scale + ground offsetY) in the character store
(localStorage). Live re-apply in lab `AnimalForm.tsx` runs via effects keyed on
`[formToon, ready]` and `[formFit, ready]`; the clean auto-fit baseline is captured
into a ref at load time (`baseFitRef`) BEFORE `setReady(true)`, and the fit override
is `base.scale * fit.scale` + `pos*scale` + `offsetY`. The game (/world
`AnimalFormLayer.tsx`) just applies `DEFAULT_TOON` (no UI). WebGL is GPU-less in the
sandbox so visuals are unverifiable here — ship the live controls and verify on a
real GPU browser.
