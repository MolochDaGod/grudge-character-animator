---
name: Weapons Mastery system (talent trees)
description: How the GRUDGE /game/panel "Weapons Mastery" point-allocation talent trees are sourced, gated, persisted, and kept drift-free with the shareable mastery.html.
---

# Weapons Mastery (panel talent trees)

The panel weapon section is TWO separate systems — keep them distinct:
- **Weapons Mastery** = a WoW-style point-allocation talent tree per weapon type. All defs are PURE in `lib/game-content/src/mastery.ts`.
- **Weapon Skills** = the live `master-weapons.json` feed browser (center "skillTree" tab now renders `WeaponSkillsFeed`, NOT the old mislabeled tree).

## Single source of truth — three consumers, never duplicate
`mastery.ts` (`MASTERY_TREES`, `MASTERY_BONUS_DEFS`, `MASTERY_POOL_CAP`) feeds ALL of:
1. the React `MasteryTree.tsx` star chart,
2. the shareable `artifacts/grudge-game/public/mastery.html` (served at `/game/mastery.html`),
3. the bonus→stat wiring in `characterStats.ts` via `applyMasteryBonusesToStats`.

**Why:** the repo's hard rule is no drift between a lib and its mirrors. `mastery.html` is GENERATED — never hand-edit it.

**How to apply:** after editing `mastery.ts`, run `pnpm --filter @workspace/scripts run gen-mastery-html`. The renderer is exported (`renderMasteryHtml`) from `gen-mastery-html.ts` and re-run by `validate-mastery-html.ts`, which is wired into root `pnpm run validate` — a stale committed HTML fails CI. The generator's `main()` is guarded by an `import.meta.url === pathToFileURL(process.argv[1])` check so the validator can import the renderer without writing the file.

## Economy & gating (all enforced in mastery.ts, tested in headlessHarness.ts)
- 1 point per character level into ONE shared pool across all 9 trees; pool clamps at `MASTERY_POOL_CAP` (100).
- Node ranks are 1/3/5; `reqPoints` gate unlocks higher tiers by points spent IN THAT tree.
- Dealloc must not strand higher-tier points: `canDeallocateMastery` simulates the refund and re-checks `treeAllocValid`.
- Bonus modes: `damage` is multiplicative (`mode:"mult"`), the rest additive (`mode:"add"`). `applyMasteryBonusesToStats` skips any stat key absent from the record, so the six bonus statKeys (damage/criticalChance/criticalDamage/attackSpeed/armorPenetration/drainHealth) MUST exist in `calculateStats`' record or the bonus silently no-ops.

## Persistence
`panelStore` holds per-entity `masteryAlloc` AND per-entity `activeMasteryTree` (the chosen specialization tree id). Both are durable: include any new per-entity mastery field in BOTH `partialize` and `migrate` (defaulting to `{}`) or it silently resets on reload. Store actions are `allocateMastery/deallocateMastery/resetMasteryTree/resetAllMastery/setActiveMasteryTree` (entity-scoped) — distinct from the same-named pure fns in game-content.

## Scoping — mastery buffs ONLY the active weapon type
Mastery is per-weapon-type, so the character sheet must fold in ONLY the active tree, never all trees. The seam is the pure pair in `mastery.ts`: `aggregateMasteryBonuses` (ALL trees — avoid for stat math) vs `aggregateMasteryBonusesForTree(alloc, treeId)` (one tree). `Panel.tsx` + `MasteryTree.tsx` summary both use the scoped fn keyed off `panelStore.activeMasteryTree[entity]`; the tree selector IS the active-spec picker (selecting a tree makes it the one that applies). **Why:** a prior build aggregated every tree at once, stacking unrelated weapon bonuses.

## Weapon Skills feed = a TIERED line tree, not a flat list
`WeaponSkillsFeed.tsx` must render category → base-weapon line → all 8 tiers (T1 Common…T8 Legendary). KEY FEED FACT: within a base line, signature/abilities/passives + iconUrl are IDENTICAL across all 8 tiers — only `stats` scale per tier. So parse skills from `tiers[0]` once and show the tier ladder for stat progression. Use the new `masterWeaponLinesByCategory(doc, order)` (groups by category→baseUuid→tiers asc); do NOT reuse `masterWeaponsByCategory` (filters `tier!==1` for the SpellBook list — changing it breaks SpellBook). Real per-line `iconUrl` on skill cards, never a hardcoded lucide weapon.
