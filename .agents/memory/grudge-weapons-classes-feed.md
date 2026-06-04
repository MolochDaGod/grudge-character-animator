---
name: Grudge weapons.json + classes.json feeds
description: Quirks of the external Grudge ObjectStore weapons.json and classes.json feeds that drive grudge-game's character/armory/spellbook/HUD screens.
---

# Grudge ObjectStore weapons.json + classes.json

Same host as weaponSkills (`https://molochdagod.github.io/ObjectStore/api/v1/`), static, no auth.
Consumed via the grudge-api client lib (never fetch directly); cached 24h.

## weapons.json (catalog of weapons across categories, ~8 tiers)
- Items are grouped under `categories` keyed by category (e.g. `swords`, `greatswords`,
  `fireStaves`, `shields`). `flattenWeapons()` preserves the category key.
- Stats are NOT a fixed shape. Each stat is a `<stat>Base` + `<stat>PerTier` pair; the SET of
  stat keys varies by category — damage weapons use damage/speed/combo/crit/block/defense, shields
  use hp/mana/block/defense (varies per shield). Compute generically over any `*Base` key:
  `value = base + perTier*(tier-1)`. Do NOT hardcode a stat list.
- Some items have NO `stats` block at all — guard before reading.
- Values can be negative and that is REAL, not a bug (e.g. shields have negative Attack Speed).
- Weapon items carry an `emoji` field, NOT an icon URL. Render the emoji as text (Slot `children`),
  not as an `<img>`. (Skill/ability icons DO have resolvable paths — see grudge-weaponskills-api.)
- `doc.total` can lag the actual item count; derive counts from the real arrays, not `total`.

## classes.json (4 playable classes + rank-tier ladder)
- `classes` keyed by LOWERCASE id (`warrior|mage|ranger|worge`). The weaponSkills feed uses
  CAPITALIZED class ids in `classRestrictions` — bridge with `CLASS_ID_TO_API`.
- `class.weaponTypes` are weapons.json CATEGORY KEYS (e.g. `swords`, `greatswords`), so they index
  directly into `weapons.categories[...]` — that's how a class's equippable weapons are resolved.
- `class.abilities[].iconUrl` is ObjectStore-relative (resolve via `grudgeAssetUrl`) and may be null —
  fall back to a local kit icon.

**Why:** the four MMO screens (/character, /inventory, /spellbook, /hud) must show ONLY this real
external data (the user explicitly rejected fabricated stats/quests/loot). The generic stat compute +
the lowercase/Capitalized class-id bridge + category-key wiring are the non-obvious glue that keeps
all four screens on the live feed.
