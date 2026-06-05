---
name: Harvest CDN icons
description: How harvest tool/node icons resolve to real ObjectStore PNGs, and which ObjectStore icon sets are trustworthy.
---

Harvest tools and resource nodes render REAL sprite PNGs from the Grudge Studio
ObjectStore CDN (`https://molochdagod.github.io/ObjectStore`) via `grudgeAssetUrl`,
the same CDN that feeds weapon/skill icons — NOT lucide/react-icons vectors and
NEVER emoji.

**Why:** user wants harvest icons to match the weapon/skill treatment. There is no
tools/nodes JSON feed (unlike weapons.json / classes.json / weaponSkills), so the
`id → icon-path` maps are **curated by hand**.

**How to apply:**
- The maps live in TWO leaf artifacts and must stay in lockstep (leaf artifacts
  can't import each other; `lib/game-content` is READ-ONLY so the maps can't live
  there): the character-viewer selector resolver and the grudge-game item-icon
  resolver. Edit both together.
- Resolvers keep returning a *component* (so call sites are unchanged); the
  component renders an `<img src={grudgeAssetUrl(path)}>`. Cache one component
  instance per path (module-level Map) so re-resolving each render keeps a stable
  identity and the img doesn't remount/flicker.
- character-viewer has no grudge-api client, so it defines its own inline
  `GRUDGE_ASSET_BASE` + `grudgeAssetUrl`.

**ObjectStore asset-set reliability (verified by montaging + viewing PNGs):**
- `sprites/ui/icons/` has descriptive filenames but UNRELIABLE art for raw
  materials: wheat/root/seeds = generic orange sacks, "wood" = an axe, "herb" = a
  rock. Only its TOOLS render correctly (hoe, watering_can, pickaxe, sickle).
- Trustworthy for node/material art: `icons/materials/*`, `icons/consumables/*`,
  `icons/496_rpg_icons/*`. Prefer these for resource nodes; verify any pick by
  actually viewing the PNG (HTTP 200 alone is not enough — names lie).
