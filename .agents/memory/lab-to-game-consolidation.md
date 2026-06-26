---
name: Lab → game (/world) consolidation
description: How lab-only systems (gamepad, multi-phase cast, shapeshift forms, appearance) were ported into grudge-game /world without mutating the lab.
---

# Lab → grudge-game /world consolidation

Lab (`character-viewer`) is the stable reference; production work goes in
`grudge-game`. Leaf artifacts CANNOT import each other, so every lab system is
**re-derived locally** under `grudge-game/src/pages/world/`, never imported.

**Why:** architecture rule — COPY into grudge-game, NEVER mutate the lab; drift
validators only guard the lib↔viewer duplications, not these world ports.

**How to apply:**
- New `/world` UI is **click/panel-driven only** — Digit1-5 are skill slots and
  Shift is sprint in /world, so no new global hotkeys (FormHud, AppearancePanel
  are dock/panel components, lucide icons only).
- Form GLBs live at `public/assets/forms/{bear,boar,goat}/*.glb` (lab tree) and
  must be on R2 (`upload-r2`, DIRS includes `assets`) for a standalone deploy.
- Appearance edits layer per-mesh visibility **overrides on top of the equipped
  gear-preset baseline**: snapshot the preset's visibility at load, apply
  overrides, publish the live mesh list, re-apply on a rev token. On character
  unload, clear the published list + baseline so the panel doesn't show stale
  parts from the old race/preset during a swap.
- Multi-phase casts extend the existing `skillCast` token (`extend`/`followRel`)
  and only apply windup for the magic pack — non-caster one-shots stay untouched.
- Headless harness (`test:world`, 179 checks) + root typecheck are the gate;
  WebGL/Rapier visuals are unverifiable in the GPU-less sandbox (NOT a regression).
- Known non-blocking drift: `formStore` has slot APIs (`formSlots`/
  `activateFormSlot`) that `FormHud` doesn't exercise (renders unlocked forms
  directly via `setForm`); harmless faithful-port leftover.
