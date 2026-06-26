---
name: In-world anim preview seam (async-load cancellation)
description: Rule for taking over a shared three.js AnimationMixer when clips load asynchronously — invalidate in-flight loads by token, not by "is an action active".
---

# In-world anim preview / mixer takeover

The `/world` character mixer is driven by mutable singletons (no React for the
frame loop). The HUD anim-test panel requests a baked clip; the character async-
loads it and crossfades the live mixer to it. Locomotion, attack, and preview all
compete for the same single `activeRef` action.

## Rule
Any code path that takes over the shared mixer (attack, race/preset reload,
explicit stop, movement-cancel) MUST invalidate *pending* async clip loads by
bumping a monotonic request token — NOT merely check whether a preview action is
currently playing.

**Why:** the original attack handler only cancelled when an action object already
existed (`if (previewActionRef.current) stopPreview()`). A preview requested but
still mid-`await` had no action yet, so attack didn't cancel it; when the load
resolved its `reqId === token` guard still passed and it faded out the attack and
preempted it. The bug only appears for *uncached* clips under a fast follow-up
input — invisible once the clip is cached, so easy to miss.

**How to apply:** keep a low-level `cancelPreviewRequests()` that does only
`token++; actionRef = null` (no `activeRef`/lock changes) and call it
unconditionally from every takeover path; let the takeover's own crossfade fade
out whatever `activeRef` points at (locomotion OR a playing preview). `stopPreview`
(the "return to locomotion" path) layers fadeOut + clear `activeRef`/lock on top.
The async `apply()` closure must early-return when its captured `reqId !== token`.

Same token discipline as the hover-cast `castSessionId` lesson: scheduled/async
work needs a generation token bumped on every state-changing takeover, not a
point-in-time "is X active" check.
