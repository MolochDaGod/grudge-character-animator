---
name: arpg-game body recenter on root (hips) between feet
description: Why/how the Heavy rig keeps the body on its ground ring during animation, layered over makeInPlace.
---

# arpg-game: keep the body anchored on its ROOT (hips), between the feet, on the ring

The `/arpg-game` Heavy lab recenters the character on the **hips (skeleton root)
every frame** (in `HeavyRig.tsx`, right after `mixer.update`): read the Hips bone
world position, convert to the rig's local frame (`rig.worldToLocal`), and ease
the model group's X/Z so the hips sit on the rig origin (the orange ring center).
Smoothed via pure `recenterStep` (k≈12) in `course/collisionMath.ts`; when a
one-shot action or traversal owns displacement it instead `decayToZero`. Gated to
`!action && !traversing` (so it covers idle / locomotion / **previews**).

**Why:** `lib/character-kit` `makeInPlace` only pins hips X/Z to a clip's FIRST
keyframe — fine for neutral clips, but aim/strafe/off-center clips sit off-center
for their whole duration and drift the body out of the ring. The user's literal
goal was "parent on model root, between the feet, inside the circle as we
animate." An earlier version chased the **foot-midpoint** instead — the user
reported that as "jumping to a set location": the midpoint swings forward/back
each stride, so the body lurched to follow it. Anchoring on the **root (hips)**
fixes that — the hips is the natural parent, sits between the feet, and moves
smoothly, so there is no per-stride lurch while still removing off-center drift.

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
