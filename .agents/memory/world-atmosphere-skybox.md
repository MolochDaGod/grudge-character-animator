---
name: /world atmosphere/skybox presets
description: How the /world sky/fog/light/weather preset system is wired, and the WebGPU material constraint that shaped it.
---

# /world atmosphere / skybox

A single SkyPreset (data: gradient/fog/lights/weather) drives the whole /world
backdrop via one `<Atmosphere preset={sky}/>` subtree. Scene background, fog, and
the three lights are now **preset-driven** (no longer hardcoded in WorldScene).
Persisted per-browser; HUD picker lives in the loadout window.

## WebGPU rejects raw GLSL ShaderMaterial
**Rule:** any custom visual in /world that needs to render on EVERYONE must NOT use a
raw GLSL `THREE.ShaderMaterial`. The world's preferred renderer is `WebGPURenderer`
(WebGL is only the fallback), and it logs `THREE.NodeBuilder: Material "ShaderMaterial"
is not compatible` and **does not render** such materials.
**Why:** the gradient sky dome is the entire backdrop — it must work on both backends,
so it bakes the vertical gradient into **vertex colors** on a `MeshBasicMaterial`
(`vertexColors:true, fog:false, side:BackSide`), recomputed when the preset changes.
Built-in materials (MeshBasicMaterial, PointsMaterial, etc.) ARE auto-converted by
WebGPURenderer; only raw GLSL ShaderMaterial is not.
**How to apply:** GrassField still uses a GLSL ShaderMaterial → it silently won't show
under WebGPU (known, accepted limitation for grass). Don't copy that pattern for
anything load-bearing; use built-in materials or TSL NodeMaterial instead.

## Preset-driven fog → custom shaders must be fed the same values
Because scene fog/lights are now preset-driven, any element with its OWN fog/light
(GrassField's shader has `uFogColor/uFogNear/uFogFar/sunDirection/sunColor/...`) must
receive the active preset and update those uniforms, or it visually diverges (e.g.
grass fades to the old purple fog under a bright Day/Paradise sky). GrassField now
takes a `sky` prop for exactly this.

## Weather layer
Lightweight `THREE.Points` (rain/snow/ash/sparkle); count scales by preset density.
The points box recenters on the `playerPos` singleton each frame so weather never runs
out; positions are mutated in-place in a typed array (no React churn).
