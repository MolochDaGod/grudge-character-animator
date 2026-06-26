---
name: Class skill tree dual source
description: Why authored class trees live in two files and must be kept in sync.
---

The authored GRUDGE class skill trees (mage/warrior/ranger/worge, tiers keyed by
`lvl`, with skill name/glyph/description/stat-bag and pick rules) exist in THREE
self-contained places that must stay identical (NOT two — the third bites you):

- `artifacts/character-viewer/src/types/grudgeClasses.ts` (`RAW_CLASSES`) — powers the
  viewer's `/` class selector.
- `lib/game-content/src/classes.ts` (`RAW_CLASSES` → `CLASSES`) — powers some grudge-game
  derivations via `CLASS_BY_ID` (prefabs, Panel, CharacterWindow).
- `artifacts/grudge-game/src/pages/classSelectorData.ts` (`CLASSES`) — the ACTUAL data
  behind grudge-game's `/game/classes` page (Classes.tsx). It does NOT import game-content;
  it is a verbatim port of the user's class-selector.html. Editing only the other two
  leaves `/game/classes` stale.

Tier renderers (Classes.tsx, lab SkillTree/SkillForgePanel) iterate `tiers` generically
keyed by `t.lvl`, so ADDING a tier is safe as long as its `lvl` is unique (e.g. ranger
companion tier added at `lvl: 3`). Skill icons resolve by NAME via separate `ICONS` maps
in classSelectorData.ts AND grudgeClasses.ts — a new skill needs an entry in BOTH or it
falls back to a placeholder (typecheck won't catch it).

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
