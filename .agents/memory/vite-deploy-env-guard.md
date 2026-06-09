---
name: Vite deploy build failures (PORT/BASE_PATH fallbacks + dev-plugin gating)
description: Two ways a vite artifact's config can break the production publish build — missing PORT/BASE_PATH fallbacks (throws at config load), and dev-only plugins (cartographer) loading during build (silent hang).
---

## Dev-only plugins must gate on `command === "serve"`, NOT `NODE_ENV`

Gate Replit dev plugins (`@replit/vite-plugin-cartographer`, `vite-plugin-dev-banner`)
on vite's `command === "serve"` via the function form
`defineConfig(async ({ command }) => ({ ... }))` — never on `process.env.NODE_ENV`.

**Why:** the deploy build does NOT set `NODE_ENV=production` for web artifacts. Each
`artifact.toml` only sets `NODE_ENV=production` in `[services.production.build.env]` for
the **api-server**; character-viewer / grudge-game have no such block, so their deploy
`vite build` runs with `NODE_ENV` unset. A guard like `NODE_ENV !== "production"` is
therefore TRUE during deploy, so cartographer loads. Cartographer scans the whole
monorepo root (`root: resolve(dirname, "..")`); for an artifact with a large `public/`
(character-viewer has ~561 MB of FBX/TGA/GLB) it stalls the build at config/startup —
vite never even prints its version line — and publish fails with NO deploy logs (build-time
hang, not a runtime error). `command === "serve"` is false during `vite build`, so the
plugins can't load in any build, dev or deploy, regardless of env vars.

**How to apply:** reproduce locally the way deploy runs it — `NODE_ENV` UNSET. With the
buggy NODE_ENV guard the build hangs with no output; with the fix it reaches
"transforming..." in seconds. The full character-viewer build is genuinely slow (large
public/) and can exceed a 120s shell timeout even when healthy — detached shell processes
get reaped between tool calls, so verify by confirming it gets PAST config-load to
"transforming...", not by waiting for full completion.

## PORT/BASE_PATH must have fallbacks or config-load throws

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
