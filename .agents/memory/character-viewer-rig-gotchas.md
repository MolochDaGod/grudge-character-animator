---
name: character-viewer rig gotchas (bone anchoring, smoothing, faces)
description: Durable constraints for the Toon_RTS character-viewer rig — how to anchor to bones, smooth low-poly joints, and add facial expression.
---

# Anchoring anything to a bone by name → use BFS shallowest-first

The Toon_RTS FBX ships **duplicate bone names** (multiple `Bip001_Head`, etc.).
`unifySkeletons` rebinds meshes to the canonical chain chosen breadth-first,
first-seen-wins, so the **mixer drives the shallowest bone of a given name**.
- **Rule:** any new code that resolves a bone by name and expects it to follow
  the animation (overlays, attachments, look-at, ragdoll) MUST select the
  shallowest match (BFS, break on first), NOT `traverse()` last-seen (DFS) and
  NOT `Map.set` last-wins.
- **Why:** anchoring to a non-driven duplicate makes the attachment static/drift
  while the body animates.

# Smoothing low-poly joints without breaking skinning

Body meshes are exported with **split vertices along hard edges** (same position,
different normals) → flat, blocky shading at wrist/ankle/elbow.
- **Fix that's safe:** average normals across vertices sharing a (quantized)
  position and write the averaged normal back. Touch ONLY the `normal` attribute.
- **Never** merge vertices or run Loop subdivision on these SkinnedMeshes:
  merging/subdividing would have to interpolate `skinIndex` (integer bone refs —
  can't be linearly blended) or move verts (changes bind pose), corrupting the
  skinning the animation + ragdoll depend on. Linear midpoint subdivision is safe
  but doesn't round the silhouette, so it isn't worth it.

# Faces have no rig — expressions must be an overlay

The heads have **no jaw/eye bones and zero blend shapes**; the face is painted
into the texture. Real facial deformation is impossible without re-authoring
geometry. Expressions are done with a procedural cartoon face drawn to a canvas
texture on a camera-facing billboard pinned to the (canonical) head bone — purely
additive, mesh/skeleton/texture untouched. Sizing/placement is tuned via
head-height-relative offsets, not absolute units (models auto-fit to ~2 units, so
absolute offsets break across races/scales).
