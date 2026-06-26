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
keep the recenter ON for **idle / locomotion / previews AND stationary one-shot
actions (reload / melee / throw)**, OFF only when the action `ownsDisplacement`
(the dodge roll) or traversal is active.

**Stationary-action gate (reload "teleport"):** the user reported reload snapping
the body ~4m sideways then animating. Cause: the gate originally suppressed the
recenter for ALL `actionRef` kinds, but only the **roll** actually moves the body
— reload/melee/throw stay planted. With the recenter off during reload, the
reload clip's first-frame hips XZ (which `makeInPlace` only pins, never zeroes) is
no longer cancelled each frame → instant offset. **Rule: the recenter must stay
enabled for PLANTED actions; disable it ONLY for actions that own body
displacement.** Gate on a per-action `ownsDisplacement` flag (true only for the
dodge roll), never on "is any action active". Any future displacement-owning
action must set that flag or the recenter will fight its movement.

**Why:** `lib/character-kit` `makeInPlace` only pins hips X/Z to a clip's FIRST
keyframe — fine for neutral clips, but aim/strafe/off-center clips sit off-center
for their whole duration and drift the body out of the ring. The user's literal
goal was "parent on model root, between the feet, inside the circle as we
animate." An earlier version chased the **foot-midpoint** instead — the user
reported that as "jumping to a set location": the midpoint swings forward/back
each stride, so the body lurched to follow it. Anchoring on the **root (hips)**
fixes that — the hips is the natural parent, sits between the feet, and moves
smoothly, so there is no per-stride lurch while still removing off-center drift.

**Deadzone (`RECENTER_DEADZONE`):** hips-anchoring then surfaced a *second* bug —
the user reported "as soon as i attached weapon my legs got retarded for a
moment." Mechanism: equipping a firearm flips the stance, crossfading idle →
aim-idle, which legitimately shifts the hips relative to the *planted* feet
(weight shift). Forcing the hips to the exact ring centre then drags the feet
sideways for the length of the crossfade. Lowering `RECENTER_K` only *slows* the
drag — the steady-state feet displacement is identical, so it does NOT fix it.
Real fix: run the residual through the pure `deadzone(v, dz)` (in
`collisionMath.ts`) before `recenterStep`, so an in-band hip lean produces zero
correction (feet stay planted) and only drift *past* `dz` is pulled back. Keep
the root "roughly between the feet," don't fight a stance's natural lean.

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
