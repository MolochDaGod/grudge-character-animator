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

# Profession emblems

Real profession art = `professionEmblem(name)` in `src/lib/itemIcons.tsx` (an `<img>` from
`${BASE_URL}assets/professions/<slug>.webp`, lucide fallback on error). It lives in
`itemIcons.tsx` (a `.tsx`) — **NOT** `foundryData.ts`, which is `.ts` and cannot hold JSX.
`foundryData.ts` still exports the lucide `professionIcon` as the conceptual fallback.
