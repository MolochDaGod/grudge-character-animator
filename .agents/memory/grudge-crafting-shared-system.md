---
name: GRUDGE shared crafting system (foundry ↔ main-panel craft tab)
description: Where the one true player-crafting state lives, and which recipe source the panel craft tab uses.
---

# Shared crafting system

`/game/foundry` and the `/game/panel` **Crafting** tab share ONE crafting state via a
single `FoundryProvider`, lifted to the App root (wraps `<Router/>` inside `WouterRouter`).
`useFoundry()` is therefore available app-wide: `{ state, updateState, checkCanCraft, craftItem }`,
with `state.inventory` (Record<name,qty>), `state.isCrafting`, `state.selectedRecipeId`.

**Rule:** the main-panel craft tab is foundry-backed — it renders `RECIPES` from
`pages/foundry/foundryData.ts` filtered to `tier <= 1` (player T0→T1), NOT the old
`PanelData.RECIPES` placeholder set. Do not reintroduce the PanelData craft path
(`selectedRecipeId`/`ownedMaterials`/`handleCraft`/`craftCounts`) — those were removed so
both surfaces stay one system.

**Why:** two parallel recipe sources existed (PanelData epic placeholders vs the real
profession recipes). The panel must mirror grudge-crafting.puter.site and share inventory
with the foundry, so the placeholder path was retired.

**How to apply:** new player-crafting work edits `foundryData.ts` (recipes/materials) and
goes through `useFoundry()`. Any new surface that crafts must consume that context, not a
local store. Since the provider is app-root, its cloud-save/auth effects run on every page.

# Item art (master-items.json)

Real per-item icons in the foundry/panel-craft come from the item-browser feed
`master-items.json` (via `grudge-api` `useGrudgeItems()` + `itemIconUrl(doc,name)`,
case-insensitive match on `name`/`baseName`), rendered through `pages/foundry/CraftIcon.tsx`
(`<img>` with onError → the supplied lucide fallback). Only ~6 named weapons currently
match (Bloodfeud Blade, Gorehowl, Grudgehammer, Bloodshiv, Wraithbone Bow, Bloodcannon);
all generic recipes/materials (ingots, ores, tier-0 starters) intentionally fall back to
lucide — that is expected, not a bug.

**Why:** the user asked the foundry to use the same real item images as the grudge-studio
item browser. `materials.json`/`consumables.json` are emoji-only (skip them); `master-items.json`
is the only feed with real per-item `iconUrl` PNGs.

**How to apply:** any new craft surface that shows an item by name should use `CraftIcon`
(pass the display name + an existing lucide as `fallback`), never a bare lucide glyph.

# Profession emblems

Real profession art = `professionEmblem(name)` in `src/lib/itemIcons.tsx` (an `<img>` from
`${BASE_URL}assets/professions/<slug>.webp`, lucide fallback on error). It lives in
`itemIcons.tsx` (a `.tsx`) — **NOT** `foundryData.ts`, which is `.ts` and cannot hold JSX.
`foundryData.ts` still exports the lucide `professionIcon` as the conceptual fallback.
