---
name: Orientation reasoning = user's screen vantage
description: How to reason about left/right/forward/up in any 3D/camera/input work — always from the user at the screen, never from inside the scene.
---

# Orientation must be reasoned from the USER's screen vantage, not the scene's

When deciding any left/right/forward/up/strafe/camera/mouse-look sign, anchor it
to what the USER sees and presses at their monitor — NOT to the character's
facing, the camera's in-scene basis, or "if I were standing in the world."

- The reference is fixed and simple: **D = the body moves toward the RIGHT edge
  of the user's screen; A = left; W = away/forward into the screen.** Mouse up =
  look up. Decide the sign so THAT is true, then make movement, the played
  strafe/loco clip, and the camera offset all agree with it.
- Do NOT get lost in model-facing handedness (e.g. "a +Z-facing rig's right is
  -X…"). That chain of reasoning is where I repeatedly flip the sign wrong.

**Why:** I keep designing "as if I'm inside the computer looking out" — a
different vantage than the user's. The user and I share ONE vantage: theirs, at
the screen. Reasoning from any other viewpoint produced mirrored strafe/camera
sign bugs (arpg-game) that the user (who has a GPU) saw immediately and I, in the
GPU-less sandbox, "reasoned through geometry" and got backwards.

**How to apply:** any movement / strafe-clip-selection / camera-shoulder /
mouse-look / aim sign work in any 3D artifact. State the intended screen-space
behavior FIRST ("D → screen-right"), then derive signs to satisfy it. When the
sandbox can't render (no GPU), say so and have the user eyeball it — do not ship
a confident geometry guess as if I could see it.
