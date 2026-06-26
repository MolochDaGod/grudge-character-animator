---
name: classSelectorData icons keyed by skill name
description: Renaming a /game/classes skill silently drops its icon unless the ICONS map is updated in lockstep.
---

In grudge-game `pages/classSelectorData.ts`, `iconFor(cls, skillName)` resolves a
class skill's icon by looking up `ICONS[cls][skillName]`. The emoji/glyph `i`
field on each skill is NOT rendered — it is metadata only; the rendered icon is
the PNG from the `ICONS` map, keyed by the **exact skill display name** (`n`).

**Why:** Renaming a skill's `n` (e.g. worge Lv0 "Bear Form" → "Heavy Form")
without adding the new name to `ICONS[cls]` makes `iconFor` return `""`, so the
skill silently loses its icon on the /game/classes page and tooltip. Typecheck
does NOT catch this (the map is `Record<string,string>`).

**How to apply:** Any time you add/rename a skill in `classSelectorData.ts`,
update the matching `ICONS[<classId>]` entry in the same edit. The `i` glyph is
safe to set to a non-emoji unicode symbol since it never renders.
