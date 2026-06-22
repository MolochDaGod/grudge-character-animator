---
name: GLB weapon loading (character-kit weapons.ts)
description: How loadWeaponMesh handles whole-scene GLB weapons vs single-node FBX, and the retargeted pistol-fire overlay
---

# GLB weapon loading

`character-kit` `loadWeaponMesh(def)` returns `THREE.Object3D` (not just `Mesh`)
and picks a path by `sourceUrl` extension:

- **`.fbx`** → extract ONE node named `def.meshName` (substring match) → single Mesh.
- **`.glb`/`.gltf`** → load the WHOLE scene (all submeshes), flatten into a fresh
  flat `Group`: clone each submesh geometry, bake its `matrixWorld`, union the
  bbox, then per-geom `translate(-center)` + `scale(normalizeLength/longestAxis)`.
  Materials become flat toon `MeshLambertMaterial` keeping a CLONED base-colour map.

**Why a Group, not a merged Mesh:** the flintlock GLB's submeshes have MIXED
vertex attributes (some carry TANGENT/TEXCOORD_1/2), so `mergeGeometries` is
fragile. A flat Group sidesteps that and keeps per-submesh textures.

**Dispose safety (avoids the shared-GLB-clone-disposal trap):** the returned
object OWNS its resources — cloned geometry + fresh materials + cloned maps — so
`disposeWeaponMesh` traverses and disposes everything WITHOUT touching the
module-level GLB/FBX source caches (which are never mutated/disposed). This is the
same ownership model the FBX path already used.

**`def.build` is gone.** The procedural `buildPistol` primitive was removed; the
pistol is now the flintlock GLB at `/assets/grudges/weapons/flintlock-pistol.glb`.
A leftover `buildPistol` reference produces a runtime `buildPistol is not defined`
in the browser (Vite still served stale modules mid-edit) — restart the artifact.

# Off-center grip → attachPos must compensate

`buildWeaponFromGlb` recenters EVERY weapon on its bbox center, so a gun's origin
lands at the *middle of the barrel*, not the grip. With a near-zero `attachPos`
the hand bone therefore grips the barrel middle. The fix is geometry, not eyeballing:
the flintlock GLB's barrel runs along +X (muzzle) and its grip drops to the
rear-bottom (weapon-local ~`[-0.125,-0.046,0]` after normalize+recenter). With the
firearm `attachRotDeg [0,90,0]` convention (shared with the rifle), seating the grip
at the hand bone origin is `attachPos = -Ry(90)·grip ≈ [0, 0.05, -0.12]` — and this
is frame-independent (weapon transform + attachPos both live in hand-local space, so
it holds regardless of the bone's world orientation). The final palm nudge is still
GPU-only; the arpg-game weapon tuner persists overrides on top in localStorage.

# Pistol-fire overlay clip

`PISTOL.fire = "pistol/pistol-fire"` is a RAC-bare-bone-skeleton clip (same family
as the rifle pack), so it needs `retarget: true` and is declared STANDALONE in
`heavyClips.ts` — it CANNOT go through `entry()`/`PISTOL_FILES` (which set
`retarget: false` for the mixamorig pistol pack). HeavyRig `fireOnce` plays it for
BOTH firearm kinds (rifle→`RIFLE.fire`, pistol→`PISTOL.fire`) over `FIRE_DUR`.
