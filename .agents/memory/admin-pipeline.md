---
name: Admin animation pipeline (api-server → char-viewer tools)
description: How the /admin upload+bake pipeline is wired across the two artifacts, and the dev-only gating fact.
---

# Admin animation pipeline

The `character-viewer` `/admin` page drives the Mixamo→Bip001 animation pipeline
through `api-server` endpoints under `/api/admin/*`.

## Cross-artifact execution: spawn, don't import
api-server runs the existing char-viewer tool scripts (`tools/uploads.mjs`,
`tools/bake-anims.mjs`) as **child processes** (`process.execPath`, `cwd =`
the character-viewer dir), rather than importing them.
**Why:** avoids cross-package imports between two leaf workspace packages
(forbidden in this monorepo) and lets the scripts resolve `three` from the
char-viewer's own node_modules. Path resolution is from the api-server bundle's
runtime location (`dist/`): `../../character-viewer`, `../../../attached_assets`.

## Dev-only gate is safe here because artifact.toml sets NODE_ENV
The admin router disables all mutating endpoints when
`process.env.NODE_ENV === "production"`. This is reliable in this project because
`artifacts/api-server/.replit-artifact/artifact.toml` explicitly sets
`NODE_ENV=production` in **both** the production build env and the production run
env. So the opt-out (`!== "production"`) gate cannot accidentally stay open in a
deployed runtime here. The same convention is used by `src/lib/logger.ts`.
Password gate is a soft shared `x-admin-password` (default `admin123`).

## Pipeline ordering + concurrency
Import job = `uploads.mjs copy` → per-category `bake-anims.mjs uploads/<cat>`
(sequential, avoids the 120s single-call timeout) → `uploads.mjs gen`. It runs
as an in-memory job (POST returns jobId, GET polls). Only ONE import may run at a
time — each run wipes/rebuilds `public/anims/uploads` + `baked/uploads`, so
overlapping runs corrupt each other; the route returns 409 with the active jobId.

## uploads.mjs scan contract
`node tools/uploads.mjs scan` prints **pure JSON to stdout** (all logs must go to
stderr) so callers can parse it. Manual category choices are persisted to
`tools/category-overrides.json` (lowercased clean-slug → category) which
`categorize()` honors over its name heuristics.
