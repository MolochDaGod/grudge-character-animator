---
name: Body tuning bone edits vs the animation mixer
description: Which bone channels survive the AnimationMixer when editing rest pose (posture/size/hand-roll) in character-viewer.
---

# Editing bones while a clip plays (character-viewer)

When layering custom per-bone edits on top of a playing Mixamo→Bip001 clip in
Scene.tsx, the channel matters:

- **bone.position** and **bone.scale** persist — the retargeted clips in this
  asset pack carry only ROTATION tracks (position tracks are stripped, scale is
  never written). So posture leans (position slide) and proportion thickening
  (radial scale) can be applied once in a React effect keyed on the tuning state.
- **bone.quaternion / rotation does NOT persist** — the mixer overwrites it every
  frame. Any rotation edit (e.g. hand-roll so hands aren't curled on weapon
  grips) MUST be re-applied inside useFrame AFTER the mixer update (and after the
  head-look pass), via `quaternion.multiply(rollDelta)`.

**Why:** spent time debugging why a one-shot rotation edit "did nothing" — the
mixer clobbers it. Position/scale looked like they "stuck" only because the clips
don't touch those channels.

**How to apply:** posture/size → effect on the tuning object; any rotation-based
pose tweak → per-frame in useFrame, last. Mirror left/right with opposite sign.
