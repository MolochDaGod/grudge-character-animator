---
name: /world parkour latch-release ordering
description: Why a wall-jump (or any latch-release) in the frame loop needs a timed lockout, not just a cleared flag.
---

# Latch-release in the /world physics frame loop

When a jump/dash *releases* a latched movement state (wall-grab) and sets a launch
velocity, clearing the latch flag is NOT enough. The same frame-loop pass that handles
the jump also re-runs the latch state machine afterward, and the wall probe / input are
still "into the wall" — so it re-latches in the same or next few frames and the climb
velocity overwrites the launch velocity. The kick-out takes several frames to clear the
probe distance (e.g. ~6 m/s out vs ~0.85 m probe ≈ 8 frames), so a single-frame guard is
insufficient.

**Rule:** arm a short *timed* lockout (seconds, decremented by delta) on release and gate
the re-engage condition on it. Order within the frame is: sample contact → handle jump
(may arm lockout) → run latch state machine (respect lockout) → apply movement velocity.

**Why:** architect-flagged same-frame re-latch made wall jumps silently fail — the player
pressed jump while holding into the wall and never left it.

**How to apply:** any new frame-loop movement state that is both auto-engaged from
contact+input AND released by an impulse (grapple, ledge-hang, mount) needs the same
lockout pattern. Pure engage/release predicates live in `parkourMath.ts`; the lockout
timer is runtime state in `GameCharacter.tsx`.
