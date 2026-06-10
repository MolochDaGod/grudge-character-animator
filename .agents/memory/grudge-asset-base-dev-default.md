---
name: grudge-game /world asset base dev default
description: Why grudge-game must serve /world assets same-origin in dev, not from R2
---

# grudge-game /world asset base: dev = same-origin, build = R2

`/world` + codex load models/textures/baked clips through `character-kit`'s
`resolveAssetUrl` (asset base set in `grudge-game/src/main.tsx` via `setAssetBase`).

**Rule:** the dev/preview default MUST be `""` (root-relative, same-origin) and the
standalone-build default the R2 bucket. Inject the default from `vite.config.ts`
`define` (`__GRUDGE_ASSET_BASE_DEFAULT__`) keyed off the Vite `command`
(`serve` → `""`, `build` → `https://assets.grudge-studio.com`). `VITE_ASSET_BASE`
still overrides. Do NOT key off `import.meta.env.PROD`/`NODE_ENV` — the deploy build
runs with `NODE_ENV=development`, same gotcha as the dev-plugin guard.

**Why:** the R2 bucket only holds whatever has been uploaded with `upload-r2`, and it
currently 404s for essentially every baked clip (verified: `sprint.json` and the
newer `uploads_*`/spaced-name clips all GET→404 on `assets.grudge-studio.com`),
while `character-viewer` (mounted at `/`, behind the shared proxy) serves ALL ~507
baked clips + the 20 building-kit GLBs locally (GET→200). Defaulting dev to R2 made
the ANIM TEST panel and BuildingKit fail to load ("clip load failed" / "kit piece
failed to load") even though `validate-anim-catalog` passes (it only checks LOCAL
file existence, not R2 membership).

**How to apply:** if `/world` anim previews or kit GLBs 404 in the workspace preview,
check the asset base — it must resolve same-origin in dev. For a real standalone
deploy the user must `upload-r2` the full `anims/baked` + `assets/world` trees first;
that is a user-run step (their R2 creds), not something reproducible in this sandbox.
