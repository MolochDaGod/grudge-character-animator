---
name: /world modular building kit
description: How the grudge-game /world environment uses the 20-piece GLB building kit, its single material seam, and the ladder-climb volume pattern.
---

# /world modular building kit

The `/world` environment is the modular building kit (20 supplied 1×1×1 GLB
modules), not primitive boxes. Files: `buildingKit.ts` (catalog/loader/material
seam), `BuildingKit.tsx` (layout + components), wired from `Environment.tsx`.

## Single material/texture seam
- `buildingKit.ts#applyKitMaterials` is the ONLY place that decides a kit piece's
  surface. Swap its body to drop in the real atlas later — nothing else in /world
  touches kit surfacing.
- **Why:** the kit GLBs reference EXTERNAL textures (`Textures/*.png`) that are NOT
  shipped. A LoadingManager URL modifier rewrites those requests to a 1×1 blank PNG
  to silence 404s; pieces are tinted by source-material name for now.
- **How to apply:** future atlas work edits only this file (place PNGs at
  `/assets/world/Textures/` + drop the stub, or load the atlas and assign per
  material name).

## Shared-clone discipline
- GLB scenes are module-cached (`sceneCache`) and `.clone(true)`'d per placement;
  clones share geometry + materials by reference. On unmount, R3F `<primitive>`
  detaches WITHOUT disposing — never dispose, or the shared cache is corrupted for
  every later placement (same trap as the character GLB clone).

## Colliders
- Solid pieces use `colliders="trimesh"` (RigidBody type="fixed"), so collision
  matches the rendered mesh exactly (openings included) regardless of internal
  layout. Water is non-solid (ground plane keeps the player up).

## Ladder climb (no new keybind)
- Ladder pieces register a world-space AABB via `worldStore` `registerLadder` /
  `unregisterLadder`; `isInsideLadder(x,y,z)` is checked each frame in
  `GameCharacter`. While inside, fwd/back drives a vertical climb (`LADDER_SPEED`)
  and the wall-grab latch is suppressed (`!onLadder`).
- **Why:** Digit/Numpad 1-9 are reserved for emotes, so climb reuses existing
  move input instead of a new global key.

## Asset hosting gotcha
- Kit GLBs live at `character-viewer/public/assets/world/<id>.glb` (tracked; only
  `models-glb/` is gitignored). grudge-game's DEFAULT asset base is R2, so the
  pieces must be uploaded (`upload-r2`, DIRS includes `assets`) for the default to
  resolve at runtime; locally set `VITE_ASSET_BASE=""` to serve them from a running
  character-viewer via the proxy. WebGL render is unverifiable headless (no GPU).
