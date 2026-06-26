---
name: SpellBook feeds (two weapon sources)
description: /game/spellbook uses master-weapons + master-spellRecipes; weaponSkills.json still serves OTHER pages — don't conflate them.
---

# /game/spellbook data sources

`/game/spellbook` (grudge-game `src/pages/game/SpellBook.tsx`) has 3 tabs, each a
different ObjectStore feed via `src/lib/grudge-api`:

- **Class Abilities** → `classes.json` (`useGrudgeClasses`).
- **Weapon Skills** → `master-weapons.json` (`useGrudgeMasterWeapons`), realigned to
  the Grudge Studio WEAPON_SKILLS reference: grouped by `category` filtered to
  `tier===1` (`masterWeaponsByCategory`); each weapon's loadout authored as
  "Name (effect)" strings parsed by `parseWeaponSkills` (signature→abilities→passives).
- **Spellcraft** → `master-spellRecipes.json` (`useGrudgeSpellRecipes`), 6 magic
  schools; `damage < 0` means a heal.

**Why it matters:** `weaponSkills.json` (`useGrudgeWeaponSkills`/`allWeaponTypes`) is a
SEPARATE feed still consumed by the HUD and character panel. The spellbook intentionally
does NOT use it anymore. When touching weapon data, confirm WHICH feed a page reads —
they have different shapes and are not interchangeable.

**Broken-CDN icons:** some staff/spell icons 404. The page hides them on error
(reference behavior). `IconImg` in SpellBook and the `Slot` kit component both set
`onError` → `display:none`, so a 404 leaves an empty slot, never a broken-image glyph.
