---
name: Panel ↔ Grudge Studio identity wiring
description: How /game/panel equipment gets real Studio uuids + deterministic GRUDGE identity, and why only weapons match the API.
---

# /game/panel equipment → Grudge Studio API + deterministic identity

`src/lib/equipmentResolver.ts` turns a per-entity loadout (PanelData `getEquipment`)
into Studio-backed, deterministically identified items used by the Equipment tab.

- **Only weapon slots (`mainhand`/`offhand`) can match the live API.** The Grudge
  Studio ObjectStore only ships a *weapon* roster (`master-weapons.json`, 868 items
  with real `uuid`/`tier`/`tierColor`/`iconUrl`). There is **no armour/jewelry/item
  feed**. Matched weapons show their real Studio uuid + tier + per-item icon and a
  "Studio" badge; everything else keeps curated CDN art.
- **Matching is by normalized name** (`baseName||name`, lowest tier wins). Many
  curated names (e.g. "Bulwark Plate" shield) won't be in the weapon roster → they
  fall through to the derived branch. That's expected, not a bug.
- **Derived items get a DETERMINISTIC id, never `generateGrudgeUUID`** — that helper
  is timestamp+counter based (non-deterministic across reloads). Use
  `itemFingerprint(SpecItem)` → `ITM-XXXXXXXX` instead.
- **Loadout hash + character id** come from game-content pure helpers:
  `equipmentHash(SpecEquipment)` → `EQP-…`, `grudgeId(seed)` → `GRDG-…`. All identity
  math is pure (game-content has no DOM/Node globals — don't import the b64url
  spawn-code codecs here, only the hash/id helpers).

**Why:** the user wanted the panel "set up with uuid + grudge studio settings for
weapons, armours, items" using the real API; the API only covers weapons, so the
honest design is real Studio identity for weapons + stable deterministic fingerprints
for the rest, rolled into one loadout hash.
