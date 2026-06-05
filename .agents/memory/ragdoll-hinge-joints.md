---
name: Ragdoll hinge joints (elbows/knees)
description: Why elbows/knees use rapier revolute joints, the single-axis approximation, and why limits are tunable.
---

# Ragdoll hinge joints

Elbows (Forearm) and knees (Calf) use a 1-DOF rapier **revolute** joint instead of
a free spherical joint so they can't flop sideways. Everything else stays spherical.

**Why:** spherical joints let elbows/knees rotate in every axis → limbs fold
sideways/backwards and look broken on death.

**How to apply:**
- Hinge axis = `cross(parentSegDir, childSegDir)` (perpendicular to the limb plane),
  with a degenerate fallback (`segDir × yAxis`, then world X) for near-straight rest
  poses. Express it in the **parent body's local frame** before building the joint.
- `JointData.revolute(anchor1, anchor2, axis)` uses **ONE axis for BOTH bodies'
  local frames** — only correct when parent and child are ~collinear at rest (true
  for idle limbs). Not a true per-frame hinge.
- Fold range via `joint.setLimits(min, max)` — exposed as `HINGE_LIMIT_MIN/MAX`
  constants because the **sign/direction is unknowable without in-browser physics
  verification** (WebGL/rapier can't be visually verified in the sandbox). If a
  joint bends the wrong way once seen live, flip the limit signs / negate the axis.
- Verify across all 6 races (different bone scales) on Die/Reset.
