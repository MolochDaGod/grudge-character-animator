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

**Why:** the dev `""` default assumes `character-viewer` (mounted at `/`, behind the
shared proxy) actually holds the assets locally. `public/assets`, `public/anims`,
`public/models-glb` are gitignored generated trees, so a freshly-set-up workspace can
have them PARTIALLY populated — e.g. `public/assets/*` present (models load) but
`public/anims/baked/` EMPTY. When that happens the `""` base fetches
`/anims/baked/<clip>.json` same-origin, `character-viewer`'s SPA returns its
`index.html`, and the JSON parse throws `Unexpected token '<', "<!DOCTYPE"` →
`[world] character load failed` and the 3D character never appears (codex Animations
page shows "Drift — declared baked file missing" for the same reason). This is NOT a
WebGL problem — in the sandbox `/world` ALSO throws "Error creating WebGL context",
but that is the GPU-less sandbox (see webgpu-fallback-world.md), not what the user sees.

**R2 membership flipped:** `assets.grudge-studio.com` NOW serves all 507 baked clips +
the assets tree (verified GET→200 for the manifest + `unarmed/fight_idle`,
`locomotion/running`; spaces in clip names need URL-encoding or curl shows `000`,
not a real 404). So pointing dev at R2 is now a valid recovery, the opposite of the
original note.

**How to apply:** if the `/world` character won't load with `Unexpected token '<'`,
check whether `public/anims/baked/` is empty locally. Quick fix WITHOUT changing the
committed dev default (which the local anim-baking workflow relies on): drop a
gitignored `artifacts/grudge-game/.env.local` with
`VITE_ASSET_BASE=https://assets.grudge-studio.com` and restart the workflow — verify
via the codex Animations page (plain fetch, no GPU needed) showing "507 baked on
disk" / "Baked" status. `.env.local` is gitignored so committed defaults + the deploy
build (R2 already its default) are untouched.
