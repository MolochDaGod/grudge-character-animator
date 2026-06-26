---
name: grudge-asset-pipeline
description: GRUDGE asset conversion pipeline — bake Mixamo FBX into rotation-only Bip001 JSON clips, convert TGA textures to WebP, regenerate mesh/anim manifests, and run the drift validators. Use when adding/replacing character FBX, baking new animations, converting textures, or when a validate step fails on mesh/anim/catalog drift.
---

# GRUDGE Asset Pipeline

Turns raw art (Mixamo FBX, Unity TGA) into the runtime-ready, drift-guarded assets the
lab and game consume. Everything lives under `artifacts/character-viewer/` (the lab owns
the assets; the game reads them root-relative through the proxy).

## Golden rules

- **The manifests are ground truth, not the catalogs.** Code references (`RACE_GEAR_PRESETS`,
  `ANIM_PACK_CLIPS`, `ANIM_LIBRARY[].baked`, `WEAPON_ATTACK_ANIM`) must resolve to a real
  file recorded in a manifest. The validators enforce this — never hand-edit a manifest.
- **Always regenerate the manifest after baking/adding assets, then validate.** A stale
  manifest is itself a validation failure.
- **Run from the right cwd.** `bake-anims.mjs` runs from the `character-viewer` artifact
  dir; the `extract-*` / `validate-*` scripts run via `pnpm --filter @workspace/scripts`.

## Baking Mixamo animations → rotation-only Bip001 clips

Script: `artifacts/character-viewer/tools/bake-anims.mjs`

```bash
# from artifacts/character-viewer
node tools/bake-anims.mjs            # bake all staged uploads
node tools/bake-anims.mjs locomotion # bake only paths matching the filter
```

- **Rotation-only** = strip every position/scale track, keep rotation tracks. This makes
  one clip retarget cleanly onto ANY race/scale (bone lengths differ) without stretching.
- **`motion=Y`** in the console is a diagnostic: the clip has non-identity rotation
  (it actually animates). It is NOT a position channel — locomotion stays in-place; the
  game drives world movement, the clip only drives the pose.
- Output lands at `artifacts/character-viewer/public/anims/baked/<category>/<name>.json`.

After baking, regenerate the anim manifest and validate (see below).

## TGA → WebP textures

- Converter: `scripts/src/convert-textures-webp.ts` — decodes with `THREE.TGALoader`
  (exact bytes) and writes lossless WebP via `sharp`.
- **flipY is centralized** in `artifacts/character-viewer/src/config/textureLoader.ts`.
  Match it exactly — a wrong flipY samples textures upside-down. Treat that file as the
  single source of truth for orientation; do not set flipY ad-hoc at call sites.
- Material spec (from Unity `.mat`): texture drives all color →
  `MeshLambertMaterial({ map, color: 0xffffff })`, no gloss/metallic/specular.

## Manifests (regenerate, never hand-edit)

```bash
pnpm --filter @workspace/scripts run extract-mesh-manifest  # → public/assets/mesh-manifest.json
pnpm --filter @workspace/scripts run extract-anim-manifest  # → public/anims/baked/anim-manifest.json
```

- `extract-mesh-manifest` scans each character FBX's bytes for `<ABBR>_*` mesh names.
  Run after adding/replacing any character FBX.
- `extract-anim-manifest` walks `public/anims/baked/**` and indexes every clip
  (`rel`, `category`, `name`, `duration`, `tracks`, plus a top-level `count`).
  Run after every bake.

## Validators (the drift gate)

```bash
pnpm run validate   # root gate: typecheck + all four validators below
```

- `validate-mesh-catalog` — fails if any `RACE_MESH_CATALOG` / `RACE_GEAR_PRESETS` mesh
  ID is missing from the FBX manifest, or a preset lacks a required slot
  (head/body/arms/legs). Warns on uncategorized FBX meshes.
- `validate-character-kit` — fails on drift between `lib/character-kit` and
  `character-viewer` (race assets + gear presets must be edited in lockstep).
- `validate-anim-catalog` — fails if `ANIM_PACK_CLIPS`, `SPRINT_CLIP`,
  `ANIM_LIBRARY[].baked`, or `WEAPON_ATTACK_ANIM` reference a baked path with no JSON,
  a clip not in the manifest, or the manifest is stale.
- `validate-glb-catalog` — fails if the HYBRID GLB pipeline's spec→kit maps miss a
  race/class, a race FBX/texture/baked clip is missing, or `glb-manifest.json` is stale.
  Input-only gate (generated GLBs are gitignored). Regenerate the manifest with
  `extract-glb-manifest` after running the `export-*` GLB scripts.

## Typical workflows

**Add new animations:** stage FBX under `public/anims/uploads_<tag>/<category>/` →
`node tools/bake-anims.mjs <tag>` → `extract-anim-manifest` → wire keys in
`lib/game-content/src/animations.ts` and/or `lib/character-kit/src/anims.ts` →
`pnpm run validate`.

**Replace a character FBX:** drop the FBX → `extract-mesh-manifest` → fix any catalog/preset
mesh IDs that no longer exist → `pnpm run validate`.

**"validate failed on a missing clip/mesh":** you renamed or removed an asset but left a
code reference. Either restore the asset+manifest or update the catalog reference, then
re-run `pnpm run validate`.
