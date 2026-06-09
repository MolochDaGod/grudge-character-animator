---
name: world facing 90° offset
description: Why /world character facing needs a -PI/2 correction on top of the heading math.
---

# /world character facing offset

The race FBX is normalized in character-kit `normalizeCharacterGroup` with an
intrinsic `fbx.rotation.y = Math.PI/2`. That normalized group is nested under the
world's `facingRef`, so the mesh's true forward is a quarter-turn away from the
`+Z` that GameCharacter's heading math (`atan2(dx,dz)`, camera-relative move
basis) assumes.

**Symptom:** the RigidBody travels in the correct direction, but the model points
90° off — W reads as facing "left", D as "forward", A as "toward camera", S as
"right". User described it as "needs to turn 90° to align."

**Fix:** keep all heading + turn-smoothing math in clean heading space, then add a
single `MODEL_FORWARD_OFFSET = -Math.PI/2` only when writing
`facingRef.rotation.y`. Do NOT bake the offset into `targetYaw`/`camFwdYaw` or the
lerp — it corrupts the smoothing wrap-around.

**Why:** the intrinsic normalize rotation exists for the lab viewer (front-to-
camera inspection); the world reuses the same group, so it inherits the offset.

**How to apply:** sign was derived from the symptom and is GPU-unverifiable in the
headless sandbox. If facing ends up reversed (180° off) flip targets; if still a
quarter-turn off the WRONG way, the offset sign should be `+Math.PI/2`.
