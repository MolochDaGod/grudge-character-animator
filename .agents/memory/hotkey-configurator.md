---
name: Hotkey configurator (/game/controller)
description: How GRUDGE's key-binding editor layers user overrides on read-only defaults, and the capture-phase pitfall that hijacks UI clicks.
---

# Hotkey configurator (codex Controller page)

The `/game/controller` page hosts an interactive keyboard+mouse rebinder. It is
DECOUPLED from the live `/world` driver: `useWorldInput.ts` owns its own hardcoded
scheme, so the configurator never rewires gameplay input — it edits a separate
persisted override layer over the read-only `DEFAULT_BINDINGS` from
`@workspace/game-content`.

## Override layering rule
- Per-camera-mode overrides (`grudge-bindings` persisted store) map `actionId -> code | null`.
- Precedence in `effectiveKey()`: explicit override wins (including `null` = explicitly
  unbound) → else fall back to the shipped `bindingFor(mode, actionId)`. "Reset to default"
  = REMOVE the override key (not set it to the default value), so future default changes flow through.

## Capture-phase pitfall (the bug that bit us)
**Do NOT add a global capture-phase `mousedown`/`contextmenu` listener to capture mouse
buttons while "armed".** A capture-phase `mousedown` fires BEFORE any on-screen button's
`onClick`, so clicking a keyboard key cap binds the mouse button instead of the key, and it
swallows every other UI click during arming.

**Why:** capture phase runs outermost-first; the board's React `onClick` (bubble/target phase)
loses the race.

**How to apply:** keep ONLY a global `keydown` capture for "press any key" + Esc-cancel.
Bind mouse buttons by CLICKING the on-screen mouse-button targets (and keys by clicking key
caps) — the board's `onPick` handles both. This matches the mockup's click-to-assign model and
avoids hijacking UI clicks.

## Conflict detection
`keyboardConflicts()` is keyboard-only — mouse codes are intentionally excluded because
defaults legitimately share LMB/RMB across attack/harvest/rts contexts. `Digit`/`Numpad` 1-9
are reserved (emotes) → amber warning, not a hard conflict.
