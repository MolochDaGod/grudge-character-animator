---
name: arpg-game gunfire VFX (textured sprites + bloom)
description: How the arpg-game shooting VFX are rendered (textured additive billboards + selective bloom) and the three-dedupe gotcha that comes with @react-three/postprocessing.
---

# arpg-game gunfire VFX

The shooting VFX pool DATA lives in `shooting.ts` (lifetimes advanced once/frame by
the rig's `updateShooting`); the firing seam is `HeavyRig.fireOnce`. The *rendering*
is `Shooting.tsx` and the bloom pass is in `LabScene.tsx`. Data model + firing seam
are decoupled from how effects are drawn — upgrade visuals by touching only the
renderer + postprocessing, never the pools.

## Rendering recipe (what makes gunfire read as "real")
- Muzzle flash + hit spark = **camera-facing additive billboards** (copy
  `camera.quaternion` each frame, then a per-slot golden-angle Z roll for variety).
  Textures are pure-black-bg PNGs → `AdditiveBlending` makes the black vanish.
- Smoke = alpha (`NormalBlending`) transparent puff, billboarded, balloons + fades;
  tinted darker than the raw texture so it reads as gunsmoke.
- Ground impact = textured **scorch decal** laid flat (`rotation-x=-PI/2`), not a billboard.
- Tracers = additive HDR streak; projectile = cone with an HDR emissive tip.
- Sprites loaded with a plain `THREE.TextureLoader` in `useMemo` (returns the Texture
  synchronously, fills in async) so the canvas never suspends; disposed on unmount.
  Committed under `public/vfx/` (small) — name avoids the deploy heavy-asset prune
  list (`assets|anims|models-glb|textures|models|envmaps`), so no R2 upload needed.

## Selective bloom (only VFX glow, scene untouched)
- `<EffectComposer><Bloom luminanceThreshold≈0.9 mipmapBlur/></EffectComposer>` inside
  the Canvas. LabScene is a **standard WebGL** Canvas (ACES tonemapping), not WebGPU,
  so the WebGL EffectComposer/postprocessing is safe here.
- Bright pools set `toneMapped={false}` and an **HDR (>1) color** (set imperatively via
  `material.color.setRGB(r,g,b)` — R3F's `color` prop type only accepts a single
  `ColorRepresentation`, so array/`>1` values fail typecheck). The high luminance
  threshold means only those bright additive effects exceed it; lit scene/character
  stay below and don't bloom.

## Gotcha: @react-three/postprocessing needs `three` in vite resolve.dedupe
**Why:** introducing `@react-three/postprocessing` + `postprocessing` (each declares a
`three` peer) made Vite pre-bundle a *second* three instance → console warning
"Multiple instances of Three.js being imported" → broken `instanceof` in the composer.
**How to apply:** add `"three"` to `resolve.dedupe` in that artifact's `vite.config.ts`
(it previously only listed react/react-dom). Any artifact that later adds postprocessing
needs the same. Only one `three` exists on disk; the dup is purely Vite optimizeDeps.

## Camera shake (trauma model) — same shooting.ts module
Gunfire screen shake is a `shake {trauma:0..1, time}` singleton in `shooting.ts`,
**separate from `recoil`**: `recoil` is a *directed* aim-climb (pitch up + yaw
jitter, exponential decay), `shake` is an *omnidirectional* punch. `addShake(recoilScale)`
bumps trauma (clamped 1); `updateShooting` advances `time` and decays trauma
**linearly** so it lands exactly on 0 (no lingering micro-jitter). `HeavyRig.fireOnce`
calls `addShake` next to each `addRecoil` (projectile + hitscan paths).
**Apply order matters:** `CameraRig` applies shake AFTER `camera.lookAt()` —
amplitude = trauma² (soft single shot → hard auto-fire rattle), two summed
incommensurate sines per axis (alloc-free) → local-axis `translateX/Y` + a `rotateZ`
roll. **Why after lookAt:** lookAt re-sets rotation each frame, so shake must be an
offset on the settled pose or it gets cancelled. Known minor caveat: the camera
collision cast resolves the *pre-shake* `desired`, so a full-trauma shake can nudge
~0.14·trauma² into nearby geometry near cover — acceptable, tune SHAKE_TRANS/ROLL on a GPU.

## Verification limit
WebGL can't init in the headless sandbox (no GPU) — the `Error creating WebGL context`
runtime error is expected and unrelated to VFX code. Bloom quality / overbloom must be
confirmed in a real GPU browser; tune `Bloom.intensity` + `luminanceThreshold` first
before touching pool logic.
