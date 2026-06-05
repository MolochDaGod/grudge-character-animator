---
name: character-kit + grudge-game 3D world
description: Why grudge-game's 3D world reuses a framework-agnostic character lib, the dual-source duplication, and the cross-artifact asset/proxy dependency.
---

# character-kit + grudge-game /world

The playable 3D world lives at route `/world` INSIDE the `grudge-game` artifact
(R3F + Rapier), rendered fullscreen outside `AppLayout`. It builds the SAME
equipment-driven character the viewer/lab does via a NEW framework-agnostic lib
`@workspace/character-kit` (three only, no React).

**Why a new lib, not import from the viewer:** leaf artifacts can't import each
other. Shared character truth (race assets, gear presets, skeleton unify, baked-clip
loader, body-texture loader, FBX load+normalize) had to move into `lib/character-kit`.

**Dual-source duplication — keep in lockstep (no automated guard yet):**
- `lib/character-kit/src/raceAssets.ts` `RACE_ASSETS` ↔ `character-viewer/src/types/races.ts`
- `lib/character-kit/src/gearPresets.ts` `RACE_GEAR_PRESETS` (6×5) ↔ `character-viewer/src/types/meshCatalog.ts`
Edit BOTH or the world renders a stale/mismatched character. A drift validator
(compare the two catalogs, like the existing validate-mesh-catalog) is a known follow-up.
`RaceId` uses the slug `"high-elves"`.

**Cross-artifact asset dependency:** character-kit fetches assets root-relative
(`/assets/*`, `/anims/baked/*`) which are served by `character-viewer` (mounted at
root). The shared proxy routes them from `grudge-game`. **`character-viewer` MUST be
running** for `/world` to load models/textures/clips in dev. If `/game` is ever
deployed standalone, make `assetBase` explicit or loads 404.

**worldStore is mutable singletons (not Zustand):** `moveInput`/`camHold`/`camState`/
`attack`/`playerPos` are module-level mutable objects read in the frame loop. Because
they persist across unmount/remount, `resetWorldInput()` MUST be called on `WorldPage`
unmount (`useEffect(() => resetWorldInput, [])`) or a remount inherits stale held
inputs / camera offsets.

**WebGL unverifiable in sandbox:** the headless preview browser has no GPU
("Error creating WebGL context"). The HUD (lucide icons, NEVER emoji) renders and the
three/rapier pipeline executes up to renderer instantiation; the canvas only paints on
a real GPU-backed browser. Verify code via typecheck + HUD screenshot + console, not
the 3D canvas.
