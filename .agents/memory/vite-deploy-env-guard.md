---
name: Vite PORT/BASE_PATH deploy build failures
description: Why every vite artifact's config must give PORT/BASE_PATH fallbacks or the production publish build throws before building.
---

Every vite-based artifact's `vite.config.ts` must provide fallbacks for the
`PORT` and `BASE_PATH` env vars, e.g. `process.env.BASE_PATH ?? "<value from
artifact.toml>"`. A config that `throw`s when they're missing breaks publish.

**Why:** Replit injects `[services.env]` (PORT, BASE_PATH) from each
`artifact.toml` ONLY into the dev workflow, NOT into the production deploy
command. Deploy runs the root `build` = `pnpm -r --if-present run build`, which
runs `vite build` for EVERY artifact with no env vars set. A config that throws
on missing BASE_PATH/PORT fails at config-load time (before any bundling), so the
recursive build aborts and publish fails with no runtime/deploy logs (it never
got to serving). The failure is build-time, so check it by reproducing the root
`pnpm run build` locally, not by reading deployment logs.

**How to apply:** the fallback value must match that artifact's own
`.replit-artifact/artifact.toml` `[services.env]` (BASE_PATH is per-artifact:
`/` for character-viewer, `/game/` for grudge-game, `/__mockup` for
mockup-sandbox). PORT only feeds the dev/preview server and is irrelevant during
`vite build`, but keep the `NaN`/`<=0` guard. Fixing ONE artifact isn't enough —
`pnpm -r build` fails on the first throwing config, so when one is found, audit
ALL vite artifacts (character-viewer, grudge-game, mockup-sandbox) in lockstep.
