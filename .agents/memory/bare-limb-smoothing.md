---
name: Bare-limb (arms_A) smoothing
description: Why rounding the Toon_RTS bare-arms forearm needs subdivision + PCA-axis radial Taubin, not boundary pinning or bbox-axis.
---

# Smoothing the bare-arms (`*_arms_A`) forearm

The bare-arms mesh in this asset pack is extremely low-poly (BRB: 44 tris / 26
unique positions; undead: 68) with a near-square cross-section, so it reads as
"blocky." Welding normals alone (the existing `smoothCharacterBodyNormals`)
fixes *shading* but not the polygonal *silhouette* — that needs added geometry.

## Non-obvious geometry facts (true of this asset pack, verified by headless FBX parse)

- `arms_A` is **two closed, watertight components** (left + right arm), **0 open
  boundary edges**. So you cannot pin "the open wrist/shoulder rim" — there is
  none. Pin by detecting each component's end caps instead.
- `arms_A` is actually the **forearm + hand** piece (skinned only to
  `Bip001_*_Forearm` and `Bip001_*_Hand`). The proximal (elbow/Z≈max) end is the
  only external join (to the upper-arm/body); the distal hand is self-contained.
- Each arm blob is **near-cubical** (e.g. 14×8×16). The true forearm→hand axis is
  a **diagonal**, not aligned to X/Y/Z. Left/right arms are **mirrored in X**.

## What works (in `utils/limbSmoothing.ts`)

1. **Linear subdivision** (each tri→4, `levels=2` ⇒ 16× tris) carrying pos/normal/uv
   averaged + a 4-bone **skin-weight blend** (`blendSkin`, top-4 renormalized) so
   animation/ragdoll are unaffected — only the *rest shape* is refined.
2. **PCA axis, NOT longest-bbox-axis.** Per connected component, take the dominant
   eigenvector of the covariance (power iteration). bbox-axis snapping mis-picks on
   near-cubical blobs (undead's top-two bbox axes differ by only ~1.04×) and would
   round along the arm length → seam drift at the body join. PCA gives the true
   continuous diagonal and auto-handles the X-mirror per component.
3. **Radial-only Taubin** (λ=0.5, μ=-0.53): remove the displacement component along
   the PCA axis so cross-sections round out while axial length is preserved exactly.
4. **End-cap pinning**: pin verts within `END_MARGIN=0.15` of each end (projected
   onto the PCA axis) so the elbow join never slides off the body.

**Verified across all 6 races:** axial dimΔ = 0.00 everywhere, radial shrink ≤0.7
units on ~15-unit arms, no NaN, skin weights stay summed to 1.

## Wiring / gotchas

- Run `smoothBareLimbs(fbx)` **before** `smoothCharacterBodyNormals(fbx)` in the
  Scene load pipeline. It sets `geom.userData.normalsSmoothed=true` so the later
  normal-weld pass skips already-rounded arms, and `limbRounded` guards re-entry.
- `toNonIndexed()` returns a NEW geometry → `subdivideAndRoundLimb` returns the
  geometry and the caller does `node.geometry = result` + `oldGeom.dispose()`.
  (arms_A is non-indexed in practice, so the swap rarely triggers, but handle it.)
- Scope strictly to `/arms_a$/i` SkinnedMeshes — never touch `_B`/`_C` (armored,
  keep hard edges) or legs/body.
- **WebGL cannot render in the sandbox or screenshot tool here** ("context could
  not be created") — validate geometry numerically via headless FBXLoader parse
  (stub document/self/window; no-op ImageLoader/TextureLoader). User verifies visually.
