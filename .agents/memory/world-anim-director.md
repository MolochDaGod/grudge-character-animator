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
