---
name: Class skill tree dual source
description: Why authored class trees live in two files and must be kept in sync.
---

The authored GRUDGE class skill trees (mage/warrior/ranger/worge, six tiers at
levels 0/1/5/10/15/20, with skill name/glyph/description/stat-bag and pick rules)
exist in TWO places that must stay identical:

- `artifacts/character-viewer/src/types/grudgeClasses.ts` (`RAW_CLASSES`) — powers the
  viewer's `/` class selector.
- `lib/game-content/src/classes.ts` (`RAW_CLASSES` → `CLASSES`) — powers grudge-game
  `/classes` + everything deriving from `CLASS_BY_ID` (prefabs, Panel, CharacterWindow).

**Why:** a lib cannot import an artifact, so the data is duplicated by design. The
game-content copy once drifted into fabricated 3-tier placeholder skills
(Firebolt / Mending Light) and the `/classes` page showed those instead of the
authored trees — the user called it "lies." Restoring it meant mirroring the viewer's
authored data into game-content.

**How to apply:** when class skills change, edit BOTH `RAW_CLASSES` blocks. The
game-content `ClassSkillDef` keeps `effects: string[]` (currently `[]` — forward hook
for the effect system) and an optional `animKey` (currently unset); `icon` (glyph) and
`stats` carry the authored richness. `effects` is `.map()`-ed by consumers so it must
stay an array, never undefined.
