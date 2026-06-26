---
name: Mesh edit gizmo (character-viewer)
description: Non-destructive per-mesh transform-gizmo editing pattern and its non-obvious Three.js/drei gotchas.
---

# Mesh edit gizmo

A user-facing Edit/Save mode lets you select a mesh and move/rotate/scale it with a
drei `<TransformControls>`, persisted per-race to `localStorage` under
`cv:meshTransforms:<raceId>`. Edits are **non-destructive**: only the mesh's
Object3D node transform is touched, never geometry or skin weights, so every edit
is reversible.

## Durable gotchas
- **drei `<TransformControls>` only auto-disables `<OrbitControls>` during drag if
  OrbitControls has the `makeDefault` prop.** Without it, dragging the gizmo also
  orbits the camera. **Why:** drei looks up the "default" controls from R3F state.
- **Restore to the PRISTINE captured transform, not identity.** Static props
  (`*_weapon_*`, `*_Shield_*`) carry real non-zero local offsets in the FBX; resetting
  an un-edited mesh to identity would teleport them. Capture each mesh's
  position/quaternion/scale once per model load (after the auto-fit/normalization
  mutations) and reset back to that.
- **The live-gizmo → store → re-apply loop is idempotent, not a fight.** Gizmo mutates
  the object, `onObjectChange` writes that exact transform to the store, the apply
  effect re-applies the same numbers → no-op. Effect ordering matters: declare the
  pristine-capture effect BEFORE the apply effect so a fresh model captures originals
  first.
- **Editing a SkinnedMesh node transform rigidly offsets it from the shared skeleton**
  → visible seams/gaps between body parts while animating. Mathematically expected.
  Static props edit cleanly; warn users in the UI before they tweak skinned body parts.
- Mesh identity is keyed by `node.name` throughout this app (visibility, presets,
  validator, gizmo). Names are unique in this asset pack, so name-keying is consistent
  — don't switch the gizmo to UUID keys in isolation.
