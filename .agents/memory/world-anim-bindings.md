---
name: /world anim-binding tool (dual-consumer singleton)
description: How the /world Anim-Test binding tool's mutable singleton drives BOTH the non-React frame loop and React UI, and the capture wiring.
---

# /world anim-binding tool

The Anim-Test "binding" tool in grudge-game `/world` lets you arm a baked clip ("Set"),
then the NEXT recognised key binds it (Digit/Numpad 1-5 = weapon-skill slot, W/Shift+W/Alt+W
= run/sprint/walk, X = idle, Ctrl+WASD = roll). Bindings are sparse OVERRIDES in a mutable
singleton (`animBindings`) mirrored to localStorage.

## Two independent change tokens — do not conflate them
- `animBindingsRev.token` is consumed by the **non-React** GameCharacter frame loop to
  re-resolve loco overrides. Bumped inside `setBinding`/`resetAnimBindings`/`loadAnimBindings`.
- React components that render the singleton (`BindingSummary`, the HUD `actionSlots`) do NOT
  observe `animBindingsRev`. The WorldPage must bump its OWN `bindRev` useState counter after
  every mutation (set/clear/reset/load) or the UI shows stale bindings.

**Why:** the singleton has no subscription. The frame loop polls a token; React needs an
explicit state bump to re-render. Forgetting the `bindRev` bump = correct gameplay but a
frozen-looking binding panel/action bar.
**How to apply:** any new UI reading `animBindings` must depend on `bindRev` (memo dep) AND
every mutation path must call `setBindRev(n=>n+1)`.

## Capture wiring (no stale closures)
`useWorldInput(skills, capture)` mounts its keydown listener once but reads `capture` through
`captureRef.current` (reassigned every render). So WorldPage can recreate `capture` via
`useMemo([armed])` and the listener always sees the latest armed clip. While armed the hook
**swallows ALL keys** (nothing acts mid-bind); Escape cancels; unrecognised keys keep it armed;
a recognised gesture (`classifyBindInput`) writes the binding and disarms.
