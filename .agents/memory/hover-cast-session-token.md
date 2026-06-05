---
name: Hover-cast timer invalidation
description: Why scheduled animation/cast timers in the viewer need a monotonic session token, not just current-state guards
---

# Scheduled cast timers must be invalidated by a session token

The viewer's extended hover-casts (per-skill) schedule `setTimeout` callbacks that
later mutate the character store (restore timeScale, swap to attack clip, settle
to grounded idle). These callbacks must NOT fire blindly when the world has moved
on under them: the player ragdolled (Die owns the bones), revived, or swapped race
(a different model loaded).

**Rule:** guard every delayed cast callback with a monotonic `castSessionId` token,
not just a snapshot of current state. Capture `sessionAtCast` at fire time; the
callback no-ops unless `getState().castSessionId === sessionAtCast` (and `!isRagdoll`).
Bump `castSessionId` in `triggerDeath`, `resetRagdoll`, and `setSelectedRace`.

**Why:** a current-state-only check (`!isRagdoll && race unchanged`) is not enough.
A quick **die → reset before the timeout fires** flips `isRagdoll` back to false on
the same race, so the stale callback becomes "valid" again and revives a dead cast
(re-floats / re-poses). The token is bumped on BOTH death and revive, so once a cast
is interrupted it stays permanently invalidated across the whole die→reset cycle.

**How to apply:** any future flow that can interrupt cast continuity (new death/revive
paths, teleport, scene reload) must bump `castSessionId` too. Keep `cancelCastTimers()`
on every fresh fire (supersede overlaps) and an unmount cleanup
(`useEffect(() => cancelCastTimers, [])`) — but treat those as belt-and-suspenders;
the session token is the correctness guarantee. 3D behaviour is unverifiable in the
sandbox, so all hover/cast values stay user-tunable + persisted.
