---
name: grudge-vfx
description: GRUDGE ability/skill visual-effects system — the skill-trigger event seam, the overlay that renders effects, and the raw Three.js particle pattern used for ability bursts. Use when adding or changing spell/ability VFX, wiring a skill button to an effect, or building particle/shader effects on the live character. For generic Three.js post-processing or shaders, use the threejs-postprocessing / threejs-shaders skills instead.
---

# GRUDGE VFX (ability effects)

The project routes all ability VFX through one event seam so skills (in the codex, the
selector, and later the game) can fire effects without knowing how they're rendered.
**NEVER emoji in rendered UI — VFX are real meshes/particles or lucide-iconed buttons.**

## The seam (where effects are triggered)

- Hook (zustand store): `artifacts/character-viewer/src/hooks/useSkillEffects.ts`
  - `fire(skill, ctx)` — the single entry point; builds and returns a `SkillTriggerEvent`,
    sets `active`, and pushes onto `recent` (capped at `MAX_RECENT`).
  - `active` — the last fired `SkillTriggerEvent` (or `null`), consumed by the renderer.
  - `recent` — recent events, for trailing/stacked effects.
- This is the integration point `replit.md` historically called `skillFx.ts#fireSkillEffect`;
  the live implementation is the `useSkillEffects` hook (there is NO `skillFx.ts` file —
  that name is stale). When wiring a new ability, call `fire(skill, ctx)` — do not render
  effects inline in the button.

## Scope: this seam is the lab (character-viewer) only

The `useSkillEffects` / `SkillEffectOverlay` seam lives in `character-viewer`. The 3D world
(`grudge-game/src/pages/world/`) has its OWN, separate skill system: weapon skills derived
by `worldSkills.ts` and bound to Q/E/R/F/G/T currently trigger **animations** (a baked clip
one-shot via `worldStore.requestSkill` → the AnimationDirector overlay), NOT visual
effects. There is no VFX wired into /world yet. When adding ability VFX to the world,
DON'T import the lab hook (leaf artifacts can't import each other) — build the equivalent
seam in `world/` (e.g. a `skillCast`-driven overlay component) following the same
event-seam + self-cleaning particle principles below. See the `grudge-animation` skill for
the world's skill/animation wiring.

## Where effects render

- `artifacts/character-viewer/src/components/viewer/SkillEffectOverlay.tsx` — watches the
  active event and renders the (currently placeholder) effect over `[data-scene-anchor]`.
  This is where you replace placeholders with real VFX.
- `GrudgeHud` / skill hotbar components turn picked skills into trigger buttons that call
  `fire`.

## Particle pattern (reference implementation)

`artifacts/character-viewer/src/components/viewer/AnimalForm.tsx` contains a raw Three.js
particle system used for ability bursts:

- `THREE.BufferGeometry` with a `position` (and usually `color`/`size`) `BufferAttribute`.
- Manual integration in `useFrame(delta)`: advance positions/velocities, fade alpha/size,
  recycle dead particles; set `geometry.attributes.position.needsUpdate = true`.
- `THREE.Points` + `PointsMaterial` (or a small `ShaderMaterial` for additive glow,
  `blending: THREE.AdditiveBlending`, `depthWrite: false`).

Copy this pattern for new bursts rather than pulling in a particle library.

## Adding a new ability effect

1. Decide the trigger: a skill button → `fire(skill, ctx)` from `useSkillEffects`.
2. Render it in `SkillEffectOverlay.tsx` (or a child), keyed off the `active` event
   (subscribe to `active`/`recent` from the store).
3. For motion/particles, follow the `AnimalForm.tsx` buffer-attribute + `useFrame` pattern;
   anchor world-space effects to the character via `[data-scene-anchor]` / a bone.
4. Keep it additive and self-cleaning (no leaked geometries/materials — dispose on unmount).

## Gotchas

- Effects must not assume a specific race/scale — read the live character transform.
- One-shot effects should clear themselves; don't leave `active` pinned or the next
  `fire` won't re-trigger an identical kind. Use a monotonic id on the event if needed.
- For full-screen color grading/bloom, prefer `threejs-postprocessing` (EffectComposer)
  over per-object hacks.
