# Weapons Mastery — talent tree system

A WoW-style point-allocation talent tree for the GRUDGE `/game/panel`, replacing
the old mislabeled "skill tree" tab.

## What it does

- One shared point pool fed by character level, capped at 100.
- A separate tree per weapon type; node ranks are 1 / 3 / 5.
- Higher tiers are gated by points spent **in that same tree**.
- De-allocation can never strand higher-tier points (it simulates the refund and
  re-validates the tree first).
- **Only the active weapon specialization applies to combat.** Selecting a tree
  makes it the active spec; only that tree's bonuses fold into the character's
  Derived Stats and Combat Power.

## How it's built

| Concern | Where |
| --- | --- |
| Pure tree/bonus definitions (single source of truth) | `lib/game-content/src/mastery.ts` |
| All-trees aggregate (informational) | `aggregateMasteryBonuses(alloc)` |
| Active-tree aggregate (used by stat math) | `aggregateMasteryBonusesForTree(alloc, treeId)` |
| Bonus → stat wiring | `applyMasteryBonusesToStats(...)` in the character stat engine |
| React UI | `artifacts/grudge-game/src/components/panel/MasteryTree.tsx` |
| Active spec + allocation persistence | `artifacts/grudge-game/src/state/panelStore.ts` (`activeMasteryTree`, `setActiveMasteryTree`) |
| Shareable spec page (generated, never hand-edited) | `artifacts/grudge-game/public/mastery.html` |

## Key rules

- `mastery.ts` is **pure** — no DOM/Node globals — so the React UI, the generated
  HTML spec page, and the stat engine can all read the same definitions.
- The `mastery.html` page is **generated** from the definitions and protected by a
  drift validator wired into `pnpm run validate`; never edit it by hand.
- Persistence: any new per-entity mastery field must be added to **both** the
  store's `partialize` and `migrate` or it silently resets on reload. The save
  format is at v4.
- Scoping fix: the character sheet must use `aggregateMasteryBonusesForTree`, not
  `aggregateMasteryBonuses` — otherwise unrelated weapon trees stack together
  (the bug this update fixed).
