---
name: Panel loadout ↔ 3D world preset bridge
description: How grudge-game shares one editable loadout between /game/panel and /game/world, and the class↔preset bijection that links them.
---

# Main Panel loadout ↔ 3D World gear preset

`/game/panel` (Main Panel) edits a `LoadoutSelection` (class or harvest); `/game/world`
renders a `PresetId` from `@workspace/character-kit`. Both are the SAME persisted state
in `panelStore` (`selectedLoadout` + `race`), so a build in the panel loads onto the live
world character and edits in the world flow back. `race` lives in panelStore too (default
`barbarians`) and must stay in `partialize` to persist.

The two vocabularies are bridged 1:1 by `src/lib/loadoutPreset.ts`:

- class `mage` ↔ preset `mage`
- class `warrior` ↔ preset `warrior`
- class `ranger` ↔ preset `ranger`
- class `worge` ↔ preset `knight`  (shapeshifter wears the heavy plate set)
- `harvest` ↔ preset `unarmed`

**Why:** the panel's domain is classes (game-content `ClassId`: mage/warrior/ranger/worge)
while the 3D character is driven by gear presets (character-kit `PresetId`:
mage/knight/ranger/warrior/unarmed). They are different union types from different packages
and will never be unified, so any new class or preset must be added to BOTH maps in
`loadoutPreset.ts` or the bridge silently falls back (`presetForLoadout` → `warrior`).

**How to apply:** never give the world its own local race/preset useState — read/write
panelStore through `presetForLoadout` / `loadoutForPreset`. `loadoutPreset.ts` only
type-imports `LoadoutSelection` from panelStore and panelStore never imports it back, so
keep that direction to avoid a cycle.

**Label trap:** a selector that picks a CLASS must NOT render the gear preset's `label`.
The `knight` preset's label is gear flavour ("Knight"/"Warchief"/"Death Knight") but it
IS the `worge` class — showing `p.label` made the /world selector read "Knight" as if it
were a 5th class. Use `classLabelForPreset(presetId)` (in `loadoutPreset.ts`: mage/warrior/
ranger/Worge/Unarmed) for any class picker; keep `p.color`/`p.description` from the preset.
