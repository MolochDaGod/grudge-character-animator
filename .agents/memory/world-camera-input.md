---
name: /world camera + input feel
description: How the grudge-game /world camera takes mouse-look + on-screen pad input, and why pointer-lock drag must self-heal.
---

# /world camera + input

The `/world` camera (grudge-game `src/pages/world/CameraRig.tsx`) has **two input
paths that feed the SAME mutable `camState` offsets** (`yaw`/`height`/`dist`,
added on top of the active action/mmo/rts mode base, then clamped per-frame in
`useFrame`):

1. On-screen HUD pads → `camHold` booleans, integrated each frame.
2. Mouse-look: drag to orbit (yaw + pitch-as-height), wheel to zoom, right-button
   grabs pointer lock. Bound to the real GL canvas via `useThree().gl.domElement`
   in a `useEffect`.

**Why they share `camState`:** keeping both paths writing the same offsets means
the clamping and the action/mmo/rts mode bases apply uniformly, and neither path
fights the other.

## Pointer-lock drag must self-heal

**Rule:** a mouse-drag camera that uses a local `dragging` flag must NOT trust
`pointerup` alone to clear it.

**Why:** pointer lock can exit via Esc / OS / tab-switch, and a button can be
released off-window — either leaves `dragging=true` and the camera spins forever.

**How to apply:** when not pointer-locked, gate drag-move on `e.buttons` actually
being held (clear the flag when `e.buttons === 0`), AND clear `dragging` on
`pointerlockchange` (when lock is lost) and on window `blur`.

## Mouse control scheme: LMB = attack, RMB = orbit

**Rule:** LEFT button triggers the primary attack (`requestAttack`); RIGHT button
owns camera orbit + strafe/focus (`aim.rmb`) + pointer lock. Pointer-lock exit and
the `dragging` flag must be gated to `e.button === 2` ONLY.

**Why:** once LMB is attack, a naive `onPointerUp` that calls `exitPointerLock` on
ANY button-up drops the RMB lock every time you click-attack while aiming. An
architect review caught this regression.

**How to apply:** in `onPointerUp`, only clear `dragging`/`aim.rmb` and exit lock
when `e.button === 2`. The aim reticle (`WorldReticle.tsx`) and all cast directions
use camera-forward = `(-sin(yaw), -cos(yaw))` (= `camFwdYaw`); keep new aim features
on that same basis so the marker matches where attacks/skills actually go.

## Sandbox caveat

WebGL won't paint in the headless sandbox (no GPU). Verify this controller by
typecheck + reasoning, not screenshots.
