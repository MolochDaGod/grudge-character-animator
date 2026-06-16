---
name: Unified action bar + keybind source
description: grudge-game has ONE shared ActionBar renderer and ONE keybind source for all surfaces — do not reintroduce per-surface bars or key maps.
---

# Unified action bar + keybind source (grudge-game)

**Rule:** Every action-bar surface — Panel (`/game/panel`), Game HUD (`/game/hud`),
and World (`/world`) — renders the single shared `components/actionbar/ActionBar.tsx`
(normalized `ActionBarSlot[]`; lucide `IconCmp` or raster `iconUrl`, NEVER emoji) and
resolves the six skill-slot hotkeys from the single `state/bindingsStore` (player
overrides layered over game-content `DEFAULT_BINDINGS`) via `lib/actionBar.ts`
(`skill_1..6`, `buildSkillCodeMap`, `useSkillHotkeyLabels`) + `lib/hotkeys.ts`
(`effectiveKey`, `keyLabel`).

**Why:** There used to be three divergent bars and a separate HUD-local `keybinds`
map plus a hardcoded world key scheme. They drifted (dup keybinds, false conflicts,
emoji glyphs). Consolidating means a remap made anywhere (Controller, HUD options) is
THE remap everywhere.

**How to apply:**
- New action-bar UI → feed `<ActionBar>` slots; never hand-roll slot markup, hotkey
  badges, cost pips, or cooldown sweeps.
- New keybind/rebind UI → read/write `bindingsStore`; never add a parallel key map.
- `bindingsStore.overrides` is `Record<CameraMode, KeyOverrides>` (action/mmo/rts);
  Controller stores PLAIN `e.code` per mode (no modifier prefix). Live keydown matches
  plain `e.code` against the mode-aware slot map.
- `hudStore` persist is v2: it dropped its old `keybinds` field (migrate strips it).
  Don't re-add keybinds to hudStore.
- Digit1-9 are now free for skills (emote ownership of that range was the old reason
  to avoid them on the bar; the shared source handles mode defaults).
- `ActionBarSlot.Icon` must be the shared `IconCmp` (lucide `size` is `string|number`)
  — a stricter `ComponentType<{size?:number}>` rejects lucide icons at typecheck.
