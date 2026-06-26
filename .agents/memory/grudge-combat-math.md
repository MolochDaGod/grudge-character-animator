---
name: GRUDGE combat-math + stats
description: Where the canonical damage/stat formulas live and the non-obvious ordering/purity rules they must obey.
---

# GRUDGE combat math + diminishing-returns stats

Canonical, framework-agnostic combat math lives in `lib/game-content/src/combat.ts`
(pure, Math-only — same purity rule as the rest of game-content: NO DOM/Node globals).
Per the spec at https://info.grudge-studio.com/stats-guide.html.

## Rules that aren't obvious from the code

- **Diminishing returns banding** (`effectivePoints`): points 1-25 count full, 26-50
  half, 51+ quarter. Both per-attribute points AND the Tactics multiplier in
  `characterStats.ts` route through this — keep them on the one curve, don't re-derive.
- **resolveAttack ordering is load-bearing:** base → ±25% variance → defense break
  (armorPen) → √defense mitigation → **block BEFORE crit** → crit mult → apply →
  effects. A blocked hit must NOT crit and must NOT reflect. Reordering changes
  balance and breaks the harness.
- **√defense mitigation** caps at 100% at `DEFENSE_FULL_CAP` (10000); never negative,
  never heals.
- **Secondary effects** (drain/absorb/reflect) each cap at 50% of damage dealt
  (`clampSecondary`).
- **Determinism:** `resolveAttack` takes explicit `varianceRoll`/`blockRoll`/`critRoll`
  in [0,1] — no internal RNG. That's what makes it testable in the headless harness and
  safe to run server-side later. Inject rolls at the call site.

**Why:** these formulas are shared truth consumed by the stat panel AND /world; any
runtime/server damage path must call `resolveAttack` directly rather than re-implementing,
or balance drifts between surfaces.

## Weapon-skill damage data

`weaponSkills.ts` carries per-tree `baseDamage` + per-node `power`/`cost{mana?,stamina?}`/
`damageType`; display damage = `weaponSkillDamage(baseDamage, node)` = round(base × power).
Staff nodes are magical/mana; others physical/stamina.

## Harness

Combat math is covered in `artifacts/grudge-game/src/pages/world/headlessHarness.ts`
(GPU-free) — DR breakpoints, √mitigation cap, 50% caps, tier clamp, block-before-crit,
determinism. Run via `pnpm --filter @workspace/grudge-game run test:world`.
