---
name: GRUDGE R2 asset host
description: How grudge-game /world gets its static assets from the user's existing Cloudflare R2, and the HEAD-vs-GET verification gotcha.
---

# GRUDGE R2 asset host

The user hosts GRUDGE static assets (`/assets/*`, `/anims/*`) on their existing
Cloudflare R2 bucket **`grudge-assets`**, exposed publicly via custom domain
**`https://assets.grudge-studio.com`** (public access + CORS `*`, GET/HEAD). This is
the user's own pipeline — do NOT create new buckets or move to Replit hosting; sync
files into this bucket additively (never overwrite/delete).

`grudge-game` defaults its asset base to that domain (see replit.md for the override
contract). The bucket layout is partly different from the repo (`BRB_Characters.glb`,
`assets/characters/*`, generic anim libs) but the exact FBX/webp/baked-clip paths the
character-kit uses resolve there.

**Why this file exists — the gotcha:** the R2 public custom domain returns **403 for
HEAD but 200 for GET**. A HEAD-based upload verifier will report false failures even
though the PUT succeeded. **Always verify uploads with GET, not HEAD.**

**Credential note:** runtime needs NO credentials (assets are public). A Cloudflare API
token is only needed for one-off uploads. The `CLOUDFLARE_API_TOKEN` secret value was
observed to be rejected by Cloudflare as invalid (code 1000) — if upload automation
fails with auth errors, the stored secret is the suspect, not the code.

**How to apply:** when adding/replacing world assets, PUT to `grudge-assets` and confirm
each path with a GET 200 on `assets.grudge-studio.com`; then ensure the repo copy under
`artifacts/character-viewer/public/` stays the source of truth.

**One bucket only — `grudge-assets` (decided).** There is NO second/`toon-rts-assets`
bucket; that name was only a stale placeholder in the repo configs (now all reconciled to
`grudge-assets`). A GET probe of `assets.grudge-studio.com` confirms `grudge-assets` holds
BOTH the game webp atlases AND the lab's heavy TGA textures, plus every race FBX,
`manifest.json`/`mesh-manifest.json`, and baked anims — i.e. enough for the viewer too (not
just the character-kit subset). A dedicated "characters" bucket is unnecessary: equipment
changes are CLIENT-SIDE mesh-visibility toggles on the one customizable FBX per race (loaded
once), so swapping gear costs no network round-trips. `grudge-game` Pages still needs no R2
binding (it fetches the external domain directly); `character-viewer` Pages binds
`ASSETS_BUCKET = grudge-assets`. Re-run `upload-r2` (now defaults to `grudge-assets`) to
additively fill any missing per-race files before deploying the viewer.
