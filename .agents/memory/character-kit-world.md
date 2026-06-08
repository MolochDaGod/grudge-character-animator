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

**Dual-source duplication — keep in lockstep (now guarded):**
- `lib/character-kit/src/raceAssets.ts` `RACE_ASSETS` ↔ `character-viewer/src/types/races.ts`
- `lib/character-kit/src/gearPresets.ts` `RACE_GEAR_PRESETS` (6×5) ↔ `character-viewer/src/types/meshCatalog.ts`
Edit BOTH or the world renders a stale/mismatched character. Drift is now caught by
`scripts/src/validate-character-kit.ts` (`validate-character-kit`), wired into the root
`validate` script (typecheck + validate-mesh-catalog + validate-character-kit) and
registered as a CI validation gate. It dynamically imports the real TS objects and
deep-compares (gearPresets' `import type` lines are stripped by tsx, so no three/DOM
runs) — prefer this over regex parsing for any future cross-file drift guard.
`RaceId` uses the slug `"high-elves"`.

**Cross-artifact asset dependency:** character-kit fetches assets root-relative
(`/assets/*`, `/anims/baked/*`) which are served by `character-viewer` (mounted at
root). The shared proxy routes them from `grudge-game`. **`character-viewer` MUST be
running** for `/world` to load models/textures/clips in dev.

**Configurable asset base (wired):** `lib/character-kit/src/assetBase.ts` owns
`setAssetBase`/`getAssetBase`/`resolveAssetUrl`/`assetLoadError`/`probeAssetHost`.
ALL kit URL builders (`loadCharacterModel`, `loadBodyTexture`, `bakedClipUrl`) now
route through `resolveAssetUrl`, so a standalone deploy points the world at any
host by setting `VITE_ASSET_BASE` (consumed once in grudge-game `main.tsx`).
Default `""` = root-relative (preserves dev/proxy behavior). `WorldPage` probes
`/assets/manifest.json` on mount and shows an amber banner + console error when
unreachable (loud-not-silent) — DO NOT regress this to a silent empty scene.
**Why:** standalone-deployed world would 404 every asset with no error.

**worldStore is mutable singletons (not Zustand):** `moveInput`/`camHold`/`camState`/
`attack`/`playerPos` are module-level mutable objects read in the frame loop. Because
they persist across unmount/remount, `resetWorldInput()` MUST be called on `WorldPage`
unmount (`useEffect(() => resetWorldInput, [])`) or a remount inherits stale held
inputs / camera offsets.

**World collision = fixed colliders, not custom detection:** the player is a
dynamic Rapier `CapsuleCollider`, so any obstacle is added simply as a `<RigidBody
type="fixed">` + collider INSIDE `WorldScene`'s `<Physics>` — no per-frame
intersection code. Convention for "block-perfect" structures (caves/entryways in
`Environment.tsx`): each visual box pairs `boxGeometry args=[w,h,d]` with
`CuboidCollider args=[w/2,h/2,d/2]` on the same body (full-size ↔ half-extents),
and entryways are GAPS left in the wall layout (no collider spans them) rather than
trigger/sensor logic. Keep new world props on this pattern.

**WebGL unverifiable in sandbox:** the headless preview browser has no GPU
("Error creating WebGL context"). The HUD (lucide icons, NEVER emoji) renders and the
three/rapier pipeline executes up to renderer instantiation; the canvas only paints on
a real GPU-backed browser. Verify code via typecheck + HUD screenshot + console, not
the 3D canvas.
