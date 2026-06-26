---
name: Grudge character panel shared modules
description: How /game/character and /game/panel share the canonical equipment slots and the stat engine in grudge-game.
---

# Grudge character panel — shared foundation

`/game/character` (CharacterWindow.tsx) and `/game/panel` (Panel.tsx) in the
**grudge-game** artifact share two single-source modules under `src/lib/`:

- `equipmentSlots.ts` — the canonical 12-slot RPG layout (Main Hand, Off Hand,
  Helm, Shoulder, Chest, Hands | Back, Neck, Legs, Feet, Ring, Relic), with
  `LEFT_SLOT_IDS`/`RIGHT_SLOT_IDS` ordering, a kit-texture map, `gearIcon()` CDN
  helper, and a `SAMPLE_LOADOUT`.
- `characterStats.ts` — the stat engine: `calculateStats(attributePoints)`,
  `calculateCombatPower`, `buildRating`, `buildTier`, `fmtStat`, `PCT_STATS`.
  Both panels MUST call these instead of re-deriving combat math, or the two
  screens drift.

**Why:** earlier each panel had its own inline copies of the slot ids and the
stat formulas, which silently diverged. Consolidating prevents that.

**How to apply:** any new slot id, slot ordering change, or combat-formula tweak
goes in `src/lib/`, never inline in a panel. `PanelData.ts` (`EQUIP_SLOTS`,
`ENTITY_EQUIPMENT`) is keyed by these canonical ids.

## Gotchas

- The kit `Slot` component (`src/components/kit/index.tsx`) renders a `<button>`.
  Never wrap it in another `<button>` (nested-button hydration error) — use a
  `<div role="button">` with `onClick`/`onKeyDown` for clickable rows that
  contain a Slot.
- Class skill trees come straight from `@workspace/game-content` `CLASSES`
  (ClassId = mage/warrior/ranger/worge; tiers at level 0 auto / 1 / 5 / 10 / 15 / 20). Auto
  tiers are always active; pick-N tiers are interactive only when
  `level >= tier.level`. Domain state now lives in the typed zustand `persist`
  store `src/state/panelStore.ts` (`usePanelStore`), NOT the old `usePersisted`/`n()`
  hook. On first run it SEEDS from the legacy localStorage keys (`character:skills`
  keyed `${classId}:${tier.level}`, `character:attrs` by classId, `character:level`,
  plus panel keys `craftCounts`/`quests`/`upgrades`) so existing saves survive, then
  persists everything under one new key. The CV selector uses the same pattern in
  `useGrudgeStore` (key `grudge:selector:v1`, wraps legacy bare JSON via a migrating
  storage). Keep ephemeral UI toggles (`activeTab`, `rcolMode`, hover) as local state.
- Per-class default attribute spreads each sum to `TOTAL_POINTS` (160).
