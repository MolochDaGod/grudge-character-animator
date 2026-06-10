---
name: /world foot IK
description: How foot planting IK is layered onto the live character in grudge-game /world without touching physics.
---

# /world foot IK (plant feet on ground + kit stairs)

Cosmetic two-bone IK that poses the leg bones so the feet rest flush on the
ground / kit steps. Pure math in `footIkMath.ts` (harness-tested), applier in
`footIk.ts` (FootIkRig, three+rapier), tunable singleton in `worldStore.ts`
(`footIkTune`, persisted), panel `FootIkPanel` in `SkillVfxEditor.tsx`.

**Ordering is load-bearing:** the IK `rig.apply(...)` MUST run AFTER the animation
director's `d.update(delta)` in GameCharacter's useFrame. The mixer overwrites the
whole skeleton each frame, so any pose written before it is discarded.

**Reads physics, never writes it.** Ground height comes from a downward
`world.castRay` that EXCLUDES the player's own body (same colliders movement uses).
The Rapier capsule + all world colliders are untouched — collision is unchanged.
Gate IK off in non-plain locomotion (`footIkActive` = grounded && !dodging &&
!onLadder && !mantled && !climbingWall && !wallRunning) so it never fights poses
those states drive themselves.

**Knee-bend sign is self-correcting at runtime** (measures before/after the solve
and flips if wrong) because hinge/joint axis direction is unverifiable in the
GPU-less sandbox — same defensive pattern as the ragdoll hinge joints.

**Why:** WebGL is GPU-only verifiable here, so the whole feature is built to be
typecheck-/harness-provable and to fail safe (skips when bones missing or
uncalibrated) rather than depend on visual confirmation in the sandbox.
