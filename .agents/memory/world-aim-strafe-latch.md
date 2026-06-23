---
name: /world RMB strafe/focus latch
description: aim.rmb is a pointer-lock-coupled latch that must clear on every lock-exit path; basis for ranged focus/crosshair.
---

# /world RMB strafe/focus (`aim.rmb`)

`worldStore.aim.rmb` = right-mouse held → strafe/focus mode. GameCharacter reads it
each frame and locks body facing to camera-forward (A/D become true strafes, S a
backstep) instead of turning to the travel heading. CameraRig owns setting it.

**Rule:** because RMB-down also grabs pointer lock, `aim.rmb` must be cleared on
*every* way the hold can end — `pointerup` (button 2), window `blur`, AND
`pointerlockchange` when lock is lost (Esc/OS exit can skip the right-button
pointerup). Clearing only on pointerup leaves strafe/focus latched on forever.

**Why:** this exact latch bug was caught in review — Esc-exit of pointer lock left
the character stuck in strafe mode. Same trap as the camera's `dragging` flag,
which already self-heals on blur + pointerlockchange.

**How to apply:** the ranged "RMB focus → crosshair / aimed shot" work extends this
same `aim` object. Any new RMB-coupled state (focus, charge) must clear on the same
three exit paths, or add a single shared `clearAim()` and call it from all of them.

Double-tap dodges live alongside this: pure detector in `inputMath.ts`
(`createDoubleTapState`/`registerTap`, window 280ms, resets after firing so no
triple re-fire), wired in `useWorldInput` keydown (non-repeat) → `requestDodge`.
Additive to the existing C-key dodge; both end at `requestDodge`.

**arpg-game mirror of this convention** (leaf artifacts can't import each other, so
it's re-derived): `controller/tpsMath.ts#moveDir(right,forward,yaw)` is the
screen-vantage move basis (W=(sin,cos), D=(-cos,sin)=screen-right) used for BOTH
locomotion and the roll axis in `HeavyRig`; `createTapState`/`registerTap` is the
double-tap dodge. **Single A/D = strafe (soft-lock), DOUBLE-tap A/D = dodge** — the
old behavior fired an instant roll on a single aim+A/D so you could never strafe.
**Trap:** the `rollTap` tracker is a module-global; `resetInput()` (called on blur +
detach) MUST clear it (`lastDir=0; lastTime=-Infinity`), or a tap before a blur
pairs with a tap after it into a spurious dodge. Caught in review.
