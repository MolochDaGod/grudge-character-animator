---
name: Additive firing-recoil overlay (Heavy TPS)
description: Why firearm recoil in arpg-game /world plays as an additive upper-body overlay, not a full-body one-shot action.
---

# Additive firing-recoil overlay

Firearm recoil in the Heavy TPS rig must play as an **additive overlay layered on
locomotion**, NOT as a full-body one-shot clip routed through the action state
machine.

**Why:** Playing the fire clip as a full-body `LoopOnce` action at weight 1 also set
the one-shot `actionRef`. That gate disables the foot-planting recenter and snaps the
legs to the firing stance every shot → the character visibly "hops" while
moving/firing (a user-reported, repeated complaint). An additive overlay adds only
the authored recoil delta on top of the running legs and never sets `actionRef`, so
recenter + movement keep working.

**How to apply:**
- Additive conversion (`heavyLoad.ts#makeAdditiveOverlay`): strip the hips
  `.position` track entirely (no root translation → no hop), then
  `THREE.AnimationUtils.makeClipAdditive(clip)` (frame-0 relative). Branch on
  `clip.additive` BEFORE the `inPlace` path.
- Play it via `mixer.clipAction(clip, undefined, THREE.AdditiveAnimationBlendMode)`,
  `LoopOnce`, reused single action ref + token guard, `reset()`+`fadeIn` per shot;
  stop it in the frame loop once `!isRunning()` so influence returns to zero. Do NOT
  call `startAction(...)` for fire.
- **Cache-isolation trap:** `loadHeavyClip` caches+mutates by `clip.key`. The additive
  transform is destructive, so the additive variant MUST use a UNIQUE key (the repo
  convention is a `#recoil`/`#suffix` key, same pack/file) and be passed by clip
  OBJECT (like ROLL_CLIP/MELEE_CLIP), kept OUT of `HEAVY_CLIPS`. Otherwise the shared
  cache hands the destroyed additive clip to the animation-browser preview (which
  plays it in normal blend mode) and the preview pose breaks.
- This is full-skeleton additive (minus hips position), not a true upper-body bone
  mask; legs receive small additive deltas only if the source recoil authored them.
- WebGL is GPU-less in the sandbox — the blend look is unverifiable here; needs a real
  GPU browser (sprint+fire+strafe+weapon-swap soak).
