---
name: Procedural face on Toon_RTS heads
description: How/why the expression face is rendered, and the constraints that shaped the approach.
---

# Procedural expression face (character-viewer)

The Toon_RTS heads have richly HAND-PAINTED faces in the shared TGA atlas
(deep-set shadowed eye sockets, warm rim-light, soft glint — painterly, no hard
outlines) but NO facial rig, jaw bone, or blend shapes. So any generative
expression (talk / hurt / excited + idle blink) must be drawn, not deformed.

## Why not composite eyes into the texture's face region
The face UVs are WARPED (the face wraps the 3D head), so the atlas face region is
distorted. Drawing 2D eyes into that region in canvas space will NOT align to the
3D face features. Ruled out. Confirmed by cropping the atlas with ImageMagick.

## Why not a camera-facing billboard
The earlier version copied `camera.quaternion` → a flat sticker that floats and
always faces you. Combined with hard cartoon eyes (white ellipse + black pupil +
black-line brows) it read as "stenciled 2D". User explicitly rejected this.

## Current approach (the one to keep)
A convex, subdivided patch attached in HEAD orientation (not camera): derive
face-forward/up in head-LOCAL space once (model faces world +Z at rest because
`fbx.rotation.y = Math.PI/2` and the default camera is at +Z), then each frame
rebuild world axes from the head bone, orient the patch, position along head
fwd/up, convert to parent-local. Lit `MeshLambertMaterial` (matches the Phong
head's lighting), `transparent`, `depthWrite:false`, negative `polygonOffset` so
it hugs the surface without z-fighting and is still occluded by helmets. Only
features are drawn on a transparent canvas, so the painted skin shows through.

**Why:** conforming + head-oriented + lit = reads as part of the painted face;
warped-UV compositing is infeasible; billboard looks like a sticker.

**How to apply:** alignment varies per race/head variant and can only be judged
visually (WebGL can't render in the sandbox). Expose user tuning (offset Y/Z,
scale, yaw, pitch) and let the user align. The head-local basis is captured from
the first rendered pose, so reset it (`localBasis.current = null`) on every model
change or it stays stale across race switches.
