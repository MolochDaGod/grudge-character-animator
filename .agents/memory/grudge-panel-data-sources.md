---
name: Grudge Main Panel data sources
description: Where each tab of grudge-game /game/panel gets its data, and the two coexisting skill-data sources.
---

# Grudge Main Panel (`/game/panel`, `artifacts/grudge-game/src/pages/Panel.tsx`)

Every tab is driven by real catalogs, not mock/random data. Two distinct skill
data sources coexist on the same screen — do not conflate them:

- **Center "Class Skills" + "Weapon Skills" tabs** read from the shared
  `@workspace/game-content` catalogs (`CLASSES`, `WEAPON_SKILL_TREES`).
- **Right-column "Skills" grid** reads from the LIVE external weapon-skill API
  (`useGrudgeWeaponSkills` in `src/lib/grudge-api`). Different shape, different
  source. Leave it intact when touching the center tabs.

**Why:** the static catalogs are the authored single source of truth; the API
feed is a separate live system. They were intentionally kept separate.

**Deterministic unlocks (no Math.random):** class pick-N tiers choose which
skills an entity has via `pickDeterministic(seed, ids, count)` in
`src/lib/usePersisted.ts`, seeded by `entityId:classId:tierLevel`. Weapon-tree
ranks unlock at character level `(rank-1)*5+1`. Same entity always yields the
same build.

**Per-entity, persisted interactive state:** crafting counts, quest track/claim,
and upgrade levels persist to localStorage under `grudge-panel:*` keyed by
entity id (`usePersisted`). Per-entity equipment lives in `ENTITY_EQUIPMENT`
(PanelData) — `null` slot = genuinely empty (two-handed bow → no off-hand; enemy
→ no gear), which is the intended way slots reflect the selected entity.
