---
name: arpg-game third-person shooter sandbox
description: How the arpg-game gun/hitscan/ammo/recoil shooter is wired (any char fires any gun, practice range).
---

# arpg-game shooter sandbox

The arpg lab (`artifacts/arpg-game`) is a TPS shooter sandbox: any character (Heavy
+ WW2 soldier skins) equips/fires any gun via the weapon tuner. No enemies.

## updateShooting(dt) must run EXACTLY ONCE per frame
Hitscan VFX pools (tracers/flashes/impacts), recoil decay, and the reload flag all
advance in `shooting.ts#updateShooting`. The **rig** (`HeavyRig` frame loop) calls it;
`Shooting.tsx` (the pooled renderer) only READS + draws the pools — it must NOT call
`updateShooting` too, or pools fade and recoil decays at double speed.
**Why:** both components run `useFrame`; double-ticking dt is an easy, silent bug.

## Recoil kicks the camera via the lookAt TARGET, not persisted camState
`CameraRig` nudges the look TARGET (`look.y += recoil.camPitch*dist`, lateral by
`recoil.camYaw*dist`) instead of mutating the persisted `camState.pitch/yaw`. Scaling
by `dist` makes the offset read as the small-angle radians stored in `recoil`.
**Why:** hitscan reads the live `camera.getWorldDirection()` (centered reticle), so the
kicked target makes the aim ray actually climb → subsequent shots track the recoiled
view, and recoil auto-recenters without corrupting user look state.

## Shooting state is framework-free singletons (mirrors grenades)
`shooting.ts` + `aimMath.ts` have no React except a `useSyncExternalStore`-compatible
ammo store (`subscribeAmmo`/`getAmmoState`/`ammoFor`/`magSizeFor`/`isReloading`/
`consumeRound`/`beginReload`/`finishReload`/`cancelReload`). `aimMath.groundHit` is pure
(plain {x,y,z}) so it's reasoned about headlessly. Ammo mag is keyed by weapon id, seeded
from `WeaponDef.magSize`.

## Firearm stance + run-and-gun
- `WeaponDef.kind` is `rifle|pistol|throwable`; `isFirearm` gates fire/reload and the reticle.
- Rifle uses dedicated RIFLE.* clips (`aimIdle`/`fire`/`reload`/`jump` + `rifleClipKey`);
  the **pistol is procedural (no mesh, no firing body clip)** → fires VFX only.
- The fire one-shot sets `allowMove:true` (run-and-gun); reload plants (`allowMove:false`).
- Body yaw locks to camera while aiming OR firing a gun so shots track the reticle.
- LMB fires when a firearm is equipped, else melee slash; R reloads; `cancelReload()` on
  weapon swap/unmount so the reload flag never sticks.

## Rifle-pack retarget bone mapping (verified correct across all chars)
The rac rifle pack is authored on a bare-bone skeleton (`Hips`/`Spine01`/`neck`/
`Armature`…); `heavyLoad.ts#RAC_BONE_RENAME` maps each to its `mixamorig*` equivalent.
Empirically verified (headless FBX parse): **FBXLoader strips the `:` colon**, so the
rig bones load as `mixamorigHips`, `mixamorigSpine1`, `mixamorigNeck` (no colon) — the
rename TARGETS must be colon-less. All 16 rifle clips animate ONLY the 18 core bones the
map covers; `Armature` (rig root) is the only dropped track (intentional). The clips do
NOT key hand/toe bones, so the hands ride the wrist/forearm pose — not a missing-track bug.
Both the Heavy rig and the soldier rig (after its `mixamorig1:`→`mixamorig:` rename in
`soldiers.ts`) bind 18/18 mapped bones → clips drive all characters identically.
**Why:** "hands don't grip" looked like a dropped-track bug; it isn't — verify track
names headlessly (parse FBX, stub `window.URL`/`Blob` + texture loaders) before "fixing".

## WebGL unverifiable in sandbox
No GPU → "Error creating WebGL context." at runtime is EXPECTED, not a regression. Verify
via `pnpm run typecheck` (root) only; tunable persisted weapon offsets cover GPU-only poses.
