---
name: Grudge HUD action-bar slots & theme recolor
description: How a WoW-style HUD action bar must bind to game-content skill actions, and how theme color controls must be applied at render time.
---

# Grudge HUD action bar must reuse game-content's canonical skill actions

game-content (READ-ONLY lib) already models the action bar: `GAME_ACTIONS` has
`skill_1..skill_6` (category `"skill"`, labelled "Action-bar slot N") and
`DEFAULT_BINDINGS` binds them per camera mode (mmo: Digit1..6; rts: Q/W/E… for
the first three). 

**Rule:** a HUD action bar must REUSE `skill_1..skill_6` for its first six slots
(resolve default key via `defaultKeyFor(cameraMode, id)`), and only invent
HUD-local ids (e.g. `slot_7..slot_10` → Digit7..Digit0) for slots beyond what the
lib defines. Also exclude `category === "skill"` rows from the keybind tab's lower
groups, since those slots ARE the action bar.

**Why:** inventing a parallel `slot_1..slot_6` on the same Digit1..6 produces real
duplicate bindings — the keybind UI then shows conflict highlights and rebinds
don't affect the live hotkey the lib expects. Reusing the canonical ids makes one
rebind THE rebind and keeps it mode-aware for free.

**How to apply:** when wiring hotkeys/keybind UIs against game-content, treat its
`GAME_ACTIONS` + `DEFAULT_BINDINGS` as the source of truth; extend, never shadow.

# Theme recolor controls must be consumed at render, not just stored

Exposing a color picker + setting a CSS var (`--hud-xp`, `--hud-cast`, …) is only
half the job. Texture-fill bars (background-image PNGs) ignore CSS color unless you
also tint them: set `backgroundColor: var(--hud-xx)` + `backgroundBlendMode:
"multiply"` on the same element as the fill image. Pick default theme colors close
to the original texture tint so the default look is preserved while the control
still visibly works.
