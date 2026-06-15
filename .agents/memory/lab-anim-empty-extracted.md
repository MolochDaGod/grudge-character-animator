---
name: Lab /viewer animations break when local extracted store is empty
description: Why character-viewer baked animations 404 to HTML, and the correctly-scoped R2 fix
---

# Lab /viewer animations break — empty extracted store

**Symptom:** `/viewer` characters render (3D models load) but NO animations play; browser
console spams `[AnimLoader] baked load failed (/anims/baked/....json): Unexpected token '<', "<!DOCTYPE"`.

**Root cause (NOT a code regression):** character-viewer serves `/assets` + `/anims`
same-origin from `public/` in dev. `public/anims` is a symlink → `attached_assets/extracted`,
which can be **empty (0 files)** in a given workspace (gitignored heavy assets not restored).
So every baked-clip fetch falls through to the SPA `index.html` → JSON parse fails. Models
still load because `public/assets/` is a real populated dir, not the empty symlink.

**Diagnosis tell:** an HTML (`<!DOCTYPE`) body means SAME-ORIGIN dev-server SPA fallback.
The R2 host returns `application/json` even on 404, so a `<!DOCTYPE` error can NEVER come
from R2 — it proves the fetch went same-origin (i.e. ASSET_BASE was empty).

**Fix:** point the lab's dev server at the R2 asset host where the clips live:
`artifacts/character-viewer/.env.local` → `VITE_ASSET_BASE=https://assets.grudge-studio.com`.
`.env.local` is gitignored and loaded only by character-viewer's Vite (root = its own dir),
so it's scoped + workspace-local. Delete it once `attached_assets/extracted` is repopulated.

**Why NOT a global env var:** arpg-game AND grudge-game also read `import.meta.env.VITE_ASSET_BASE`.
A global value would push grudge-game `/world` (and arpg-game) onto R2 in dev, where they 404
on un-uploaded clips — grudge-game dev is intentionally same-origin for exactly this reason.
Always scope an asset-base override to the one artifact that needs it.

**Known gaps on R2:** a small subset of lab catalog entries are NOT uploaded to R2 and stay
broken until re-baked/uploaded: the `uploads/*` namespace (e.g. `uploads/action/Cards`,
`uploads/special/Hip_Hop_Dancing`, `Dancing_Running_Man`) and `longbow/standing idle 02 looking`.
Many have working `action/*` equivalents (`action/hip hop dancing`, `action/bboy hip hop move`).
Verify a clip with `curl -o /dev/null -w '%{http_code}' "https://assets.grudge-studio.com/anims/baked/<url-encoded path>.json"`.
