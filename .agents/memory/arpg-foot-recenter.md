---
name: arpg-game body recenter between feet
description: Why/how the Heavy rig keeps the body on its ground ring during animation, layered over makeInPlace.
---

# arpg-game: keep the body centered between its feet on the ground ring

The `/arpg-game` Heavy lab recenters the character on the **foot-midpoint every
frame** (in `HeavyRig.tsx`, right after `mixer.update`): average LeftFoot/RightFoot
world positions, convert to the rig's local frame (`rig.worldToLocal`), and ease
the model group's X/Z so that midpoint sits on the rig origin (the orange ring
center). Smoothed via pure `recenterStep` (k≈12) in `course/collisionMath.ts`;
when a one-shot action or traversal owns displacement it instead `decayToZero`.
Gated to `!action && !traversing` (so it covers idle / locomotion / **previews**).

**Why:** `lib/character-kit` `makeInPlace` only pins hips X/Z to a clip's FIRST
keyframe — fine for neutral clips, but aim/strafe/off-center clips sit off-center
for their whole duration and drift the body out of the ring. The user's literal
goal was "root in the middle between the feet, inside the circle as we animate."
Runtime foot-centering is robust for ALL clips, including ones whose authoring is
off-center.

**How to apply:**
- It's **arpg-only and additive** — does NOT touch the shared `makeInPlace`
  (which still helps grudge-game/soldiers). The two cooperate: makeInPlace strips
  gross clip translation, foot-centering removes the residual off-center.
- Side effect (intended): the persisted character **tuner X/Z offset is absorbed**
  by centering during non-action frames (Y is untouched). Auto-centering wins —
  that's the whole point. If a deliberate lateral offset is ever wanted, exclude
  tuner X/Z from the recenter residual instead of fighting it.
- Pure helpers (`recenterStep`/`decayToZero`) are harness-tested in
  `course/headlessHarness.ts` (`pnpm --filter @workspace/arpg-game run test:course`)
  — convergence to `-intrinsic` is the assertion. Visual smoothness (RECENTER_K)
  is unverifiable in the GPU-less sandbox; tune in a real browser if a walk bob
  shows.
