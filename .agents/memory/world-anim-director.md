---
name: /world AnimationDirector + dodge timing
description: How the /world gameplay anim system blends locomotion + overlays, and why physics-coupled one-shots (dodge) need a window gate, not just a request-token guard.
---

The grudge-game `/world` animation system centralizes the AnimationMixer in an
`AnimationDirector` (pure three, no React). It runs a damped `gait` scalar
(idle→walk→run→sprint) blend tree plus ONE overlay channel scaled by
`overlayInfluence` so locomotion + overlay weight never exceeds 1. Overlays
(preview / skill / dodge) use CLONED clips so reusing a locomotion clip as an
overlay can't fight the loco action's weights. Input buffering fires a queued
one-shot when the active overlay enters its blend-out window.

**Rule:** a one-shot whose meaning is coupled to a physics/gameplay window
(the dodge clip ↔ the dodge impulse window) must be gated on that window still
being active when its async clip load resolves — NOT only on the per-channel
request token.

**Why:** the request token (`dodgeReqRef`) only drops a load when a *newer*
dodge or a reload supersedes it. A first-use uncached / slow clip load can
resolve AFTER the short impulse window (DODGE_TIME ~0.4s) has already elapsed
with no newer request, so the token still matches and the clip plays a stray
roll while the character is idle or running. Animation desyncs from movement.

**How to apply:** in the dodge clip's `go(clip)` callback, after the token
check, also bail if `dodgeTimerRef.current <= 0` (burst window elapsed). The
cached path calls `go` synchronously while the timer is still primed, so it
always plays; only genuinely-late loads are dropped. Skill/preview one-shots are
NOT physics-coupled, so they intentionally play whenever they resolve — only add
a window gate to overlays tied to a movement/physics burst.

## Sprint band reuses the run clip (don't trust a standalone sprint upload's facing)

**Rule:** the sprint locomotion band is a CLONE of the loadout's own run clip,
sped up via `setLocoTimeScale("sprint", SPRINT_MULT)` — NOT a separate sprint
upload. A baked rotation-only clip carries the body's facing in its topmost bone
track (`Bip001_Pelvis`, no separate Bip001 root track); a Mixamo upload baked
facing the opposite way makes the whole body face ~180° backwards at full sprint
weight (gait=1 settles entirely on that one action).

**Why:** the standalone `SPRINT_CLIP` (`uploads_2026_06/locomotion/running`) was
baked ~180° opposite the per-loadout run clips, so sprinting ran backwards.
First-frame / averaged pelvis-quaternion yaw is NOT a reliable facing proxy here
(clips from different mocap sources bake different pelvis bind orientations — the
known-good clips don't even cluster), and WebGL won't render headless, so the
orientation can't be verified analytically or by screenshot. Reusing the run clip
guarantees identical (correct) facing.

**How to apply:** clone the run clip for the sprint band (a distinct
`AnimationClip` → distinct mixer action → no weight collision with the run band).
Per-band timeScale must be STICKY: `setLocoClip` (the anim-test rebind tool)
builds a fresh action at timeScale 1, so `AnimationDirector` stores
`locoTimeScale[state]` and reapplies it on every (re)build — otherwise a sprint
rebind/reset silently drops the cadence. Harness asserts the timeScale survives a
rebind (`getLocoTimeScale`). To verify a sprint clip's facing for real, a GPU
browser is required.

**Same batch, same flip:** the climb-loop overlay (`action/climbing ladder`) is
from the same Mixamo upload batch and is also baked ~180° off, so at full climb
weight the body faced away from the wall. There's no equivalent correct clip to
reuse (unlike sprint→run), so it's corrected at the FACING level: a tunable
`CLIMB_FACE_OFFSET = Math.PI` added to `facingRef.rotation.y` ONLY in the climb
branch (not dodge — the dodge clip faces fine). `faceYawRef` stays semantically
"into the wall"; the offset just counters the clip's baked flip. The 0.15s
overlay ramp leaves a tiny transient, acceptable vs a sustained wrong facing. The
mantle clip (`locomotion/climbing_to_top`) is NOT from that batch and faces
correctly — leave it. Pelvis-quaternion yaw comparison can't pin the exact angle
(pose differs too much from idle), so 180 is inferred from the batch precedent +
"climb vs walk ≈ 178° about the pelvis-Z axis"; treat the constant as tunable.
