---
name: /world headless harness
description: Where the GPU-free /world math test lives, why it lives there, and how the runtime math is structured so the test guards the real code.
---

# Graphics-free /world preview harness

`/world` (R3F + Rapier + WebGL VFX particles) can't run in the headless sandbox —
no GPU, WebGL context fails. The harness validates the **math/data** the world
depends on with plain assertions, no WebGL/R3F/Rapier.

## Where it lives — and why NOT in `scripts`
**Rule:** harness lives IN `artifacts/grudge-game` (`src/pages/world/headlessHarness.ts`),
run via `tsx`, NOT in `@workspace/scripts`.

**Why:** the repo architecture rule is that leaf packages (`artifacts/*`, `scripts`)
must never import each other. The world math (skillVfx, aoe, parkour) is grudge-game
code, so the test that imports it must also be grudge-game code. Run via a
`test:world` script (needs `tsx` in grudge-game devDeps, catalog), wired into the
root `pnpm run validate` chain.

## How to apply — test the REAL runtime math, not a copy
The math was **extracted** from the React/R3F runtime into pure number-only modules
so the harness imports the same code the game runs:
- `aoeMath.ts` — radial AoE explosion impulse (distance falloff, direction, mass)
  + swept slash-wave angular knockback. `SkillVfxOverlay.tsx` calls these.
- `parkourMath.ts` — wall-normal flatten/fallback, wall-run/climb/wall-jump velocity
  solves, `canWallRun` gating, `PARKOUR` constants. `GameCharacter.tsx` calls these.
- `skillVfx.ts` — already pure (`defaultVfxForSkill`/`elementForSkill`); harness
  asserts magical-vs-mundane shape, rank scaling, and invariants over every real
  `WEAPON_SKILL_TREES` node.

If you add new world math, put the pure part in one of these modules (or a sibling)
and add assertions — don't re-implement math inside the harness or it drifts.

**Caveat (documented in the harness output + replit.md):** this only guards numbers.
Actual particle visuals and real Rapier physics behaviour still need a real GPU browser.
