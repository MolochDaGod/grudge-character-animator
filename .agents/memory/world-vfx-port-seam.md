---
name: /world VFX port seam
description: How ported weapon-skill VFX attach to the live character in grudge-game /world (charAnchors + WorldVfxLayer), and the WebGPU material constraint.
---

# /world VFX port seam (Hot Hands aura + blade-trail Slash)

Ported effects from the user's vfx-sandbox into grudge-game `/world` attach to the
live character through ONE seam, not the old sandbox store/muzzle coupling:

- `worldStore.charAnchors` = mutable singleton `{handL, handR, tip, tipReady, token}`.
  `GameCharacter` publishes hand bones on model load (name match `Bip001_R_Hand` /
  `Bip001_L_Hand` — unified Bip001 skeleton names hands identically across races),
  clears them on unload, and writes the right-hand world pos into `charAnchors.tip`
  **every frame AFTER `mixer.update` + foot-IK** (so the trail samples the swing pose).
  Must `bone.updateWorldMatrix(true,false)` first — useFrame runs before R3F's render
  traversal refreshes bone world matrices.
- Triggers are token singletons: `vfxAura{on,token}`+`setVfxAura`, `vfxSlash{token}`+
  `requestVfxSlash`. `WorldVfxLayer` polls the tokens and renders `HotHands` (re-parents
  fire Points under the hand bones, counters world-scale) + maps `BladeTrail` spawns.
- `WorldVfxLayer` renders OUTSIDE `<Physics>` (same class as GrassField/WorldReticle —
  purely visual, no colliders).
- `resetWorldInput()` (unmount) clears charAnchors + aura/slash, like other world state.

**Why the seam matters:** keeps VFX decoupled from the old sandbox; reuse `charAnchors` +
`WorldVfxLayer` for future weapon-skill VFX phases (projectile/impact/aura/buff/etc.)
instead of re-coupling to bone refs scattered through GameCharacter.

## WebGPU material constraint (hard rule)
`/world` renderer is WebGPU (WebGLRenderer fallback). **NO raw GLSL / ShaderMaterial** in
ported effects — TSL NodeBuilder throws `Material "ShaderMaterial" is not compatible` (the
grass field already logs this; it's pre-existing, not a regression). Use only built-in
materials that auto-convert: `PointsMaterial`+CanvasTexture, `MeshBasicMaterial`+
vertexColors+AdditiveBlending+map. Verified by typecheck + page-load only; actual visuals
need a real GPU browser (sandbox is headless, no GPU) — user verifies each effect.
