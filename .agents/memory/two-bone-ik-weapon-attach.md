---
name: Two-bone IK solver + weapon attach (character-kit)
description: How the generic two-bone IK solver and runtime weapon-mesh attach/disposal in lib/character-kit work, and the headless ways to verify them.
---

# Two-bone IK + weapon attach (lib/character-kit)

Generic, framework-agnostic (three-only) two-bone IK + weapon extraction live in
`lib/character-kit` (`twoBoneIk.ts`, `weapons.ts`) so any artifact (arpg-game,
viewer, grudge-game) can reuse them. arpg-game uses them to seat a gun in the
Heavy's right hand and pin the support hand to the foregrip.

## IK solver: use the geometric construction, NOT interior-angle deltas

The robust `solveTwoBoneIk(root, mid, tip, targetWorld, poleHint?)` places the
elbow **analytically** (law of cosines for the root angle, rotate the
root→target dir about the current bend-plane normal, step `lenAB` along it), then
aligns bone1 onto a→elbow and bone2 onto elbow→target with
`setFromUnitVectors`.

**Why:** the textbook "measure current interior angle, rotate by (target −
current) about a cross-product axis" approach is **sign-fragile** — getting the
rotation sign wrong about the axis leaves the tip far from the target (measured
~0.10 tip error in a harness). The construction is **sign-tolerant**: alignment
via `setFromUnitVectors` always points the bone the right way, so convergence
never depends on a sign. A wrong axis sign at worst mirrors the elbow side; the
tip still reaches. Verified ~0.0 tip error on reachable targets, graceful clamp
on unreachable.

**How to apply:** call AFTER `mixer.update(dt)` (the mixer overwrites every bone
each frame); operates in world space, writes local quats. Keep the bend-plane
axis from the current pose so the elbow keeps its natural side; `poleHint` only
matters when the limb is dead-straight.

In **arpg-game**, the mixer is advanced by `ArpgAnimDirector.update` (not a bare
`mixer.update` in the rig). Support-hand path uses `solveTwoBoneIkBlended` + left
wrist roll only — **never** roll the right hand (weapon parent). See
`arpg-weapon-mixer-grip.md`.

## Verifying IK headlessly (GPU-free)

IK is pure transform math → fully checkable without a GPU. Build a 3-bone chain
under a transformed parent, set targets, run the solver, assert
`tip.getWorldPosition()` ≈ target for reachable cases. **Running tsx in this
repo:** `tsx` is only a bin of `@workspace/scripts`, and `--filter` runs from
that package's dir, so pass an ABSOLUTE path:
`pnpm --filter @workspace/scripts exec tsx /home/runner/workspace/.local/foo.ts`
(a relative path resolves against `scripts/` and ERR_MODULE_NOT_FOUNDs).

## Weapon mesh attach + disposal

`loadWeaponMesh(def)` extracts a named node from a character FBX (the weapon
ships inside the body pack, e.g. "Mauser 98"/"Grenade" in the WW2 soldier),
bakes its authored world rot/scale (drops translation), normalizes longest axis,
recenters to origin, and builds a fresh `MeshLambertMaterial` + texture **per
call** — so each returned mesh OWNS its geometry+material+texture.

**Why it matters:** because each mesh owns fresh GPU resources, every removal
MUST go through `disposeWeaponMesh` (geometry + every material + every
`material.map`), or rapid weapon swaps / tuner scrubbing leak materials+textures
and eventually crash the WebGL context. Geometry-only dispose is a leak. The
shared FBX **source** cache is never disposed (only the per-instance clone). When
falling back to the source material's map (no `textureUrl`), CLONE the map so
disposal never frees the shared cached texture.

**Async lifecycle:** swap/detach is driven by a React effect over
`[group, enabled, weaponId]`. Use a monotonic load token: bump it on cleanup,
and in the `.then` discard+dispose any mesh whose token is stale or whose bone
ref is gone — otherwise a late resolve attaches to an unmounted/stale rig.

## Seating values are GPU-unverifiable → ship a persisted tuner

Exact hand offset/rotation/scale + foregrip point can't be checked headlessly
(no GPU). Catalog defaults are only a starting pose; the arpg-game
`weaponState.ts` (plain `useSyncExternalStore`, localStorage) persists live
slider overrides that the frame loop reads each frame. Same recurring pattern as
the weapon-attach/ragdoll/foot-IK work — tune in-app, persist, don't hard-code.
