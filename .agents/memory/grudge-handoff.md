---
name: GRUDGE front-door → viewer hand-off
description: How the class-selector front door applies a gear preset into the 3D viewer without clobbering edits or looping
---

# GRUDGE selector → viewer hand-off

The Foundry (`SelectorPage`, route `/`) hands a chosen build into the 3D viewer
(`/viewer`) by stashing a **one-shot** `pendingPresetId` on `useCharacterStore`
plus `setSelectedRace(...)`, then navigating. The viewer consumes it in an effect.

**Rule:** never apply a gear preset until the model's `meshNames` are populated.
`setSelectedRace` clears `meshNames` and `Scene` repopulates them only after the
FBX finishes loading. The hand-off effect must gate on `pendingPresetId && meshNames.length > 0`, apply once, then immediately `setPendingPreset(null)`.

**Why:** applying against an empty/stale mesh list silently hides nothing (or the
wrong things); and leaving the pending flag set re-applies the preset on every
later `meshNames`/edit change, clobbering the user's manual mesh toggles and
risking effect loops. The one-shot clear makes it idempotent and edit-safe, and
covers both same-race (already loaded) and race-change (re-load) paths.

**Worg class:** has no dedicated mesh preset — its `presetId` maps to `warrior`,
and the viewer effect also falls back `requested -> warrior -> unarmed` defensively.

**Gotcha:** any secondary "open viewer" shortcut must route through the same
hand-off (`enterViewer()`), not a bare `navigate("/viewer")`, or the viewer shows
stale prior state instead of the current Foundry selection.
