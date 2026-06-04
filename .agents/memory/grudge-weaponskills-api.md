---
name: Grudge weaponSkills API
description: Quirks of the external Grudge ObjectStore weaponSkills.json feed used by grudge-game's live skill grid.
---

# Grudge ObjectStore weaponSkills API

Feed: `https://molochdagod.github.io/ObjectStore/api/v1/weaponSkills.json` (GitHub Pages, static).
Skill icons resolve at `https://molochdagod.github.io/ObjectStore/<skill.icon>`.

Quirks (not derivable from our code — they live in the external feed):
- `weaponType.id` values are UPPERCASE (`SWORD`, `BOW`, `GREATSWORD`, `OFFHAND_RELIC`, …).
- `classRestrictions` can list weapon types that DON'T exist in `weaponTypes` (e.g. `SCYTHE` is in
  Warrior's restriction list but has no entry in `weaponTypes`). Always filter "weapons for a class"
  against the actual `weaponTypes` set, or you'll surface phantom weapons.
- Class ids are capitalized: `Warrior | Mage | Ranger | Worge`. Entities whose class isn't one of
  these (enemies like `Beast`) map to zero API weapons — callers must fall back gracefully.

**Why:** the panel's right-column skill grid is driven by the active entity's *equipped* weapon.
Bind the grid to an explicit equipped-weapon id, not "first allowed weapon", or it silently shows the
wrong tree. Non-mapped classes need a fallback path so the UI doesn't render an empty grid.
