# Deploying the Character Viewer to Cloudflare (from your local machine)

This guide covers shipping the **`character-viewer`** artifact to **Cloudflare
Pages**, with its large 3D assets served from **Cloudflare R2**.

> The character viewer is a 100% static single-page app (Vite + React + Three.js).
> It has **no runtime server dependency** — it only `fetch`es static JSON/FBX/TGA
> files. That makes it a clean fit for Cloudflare Pages. The `api-server` artifact
> is *not* required for the viewer to run and is not covered here.

---

## 0. What gets deployed

| Part | Size | Where it goes |
|------|------|---------------|
| Built SPA (`dist/public`: html/js/css) | small (~a few MB) | **Cloudflare Pages** |
| `assets/` (FBX models, TGA textures, manifests) | ~273 MB, 127 files | **R2** (recommended) |
| `anims/` (baked JSON + source FBX) | 335 files | **R2** (recommended) |
| `models-glb/` (baked GLB pipeline output + `glb-manifest.json`) | generated, ~18 MB | **R2** (recommended) |

You *can* push everything to Pages (the file count is well under the 20,000-file
limit), but each binary is re-uploaded on every deploy and individual files must
stay under 25 MiB. Offloading the big static assets to R2 keeps each Pages deploy
small and fast, and lets you update assets without redeploying the app.

---

## 1. Prerequisites (one time)

```bash
# Node 24 + pnpm (this repo pins Node 24)
node -v        # should be v24.x
npm i -g pnpm

# Cloudflare CLI
npm i -g wrangler
wrangler login   # opens a browser to authorize your Cloudflare account
```

You also need a Cloudflare account with **Pages** and **R2** enabled (R2 requires
adding a payment method, but has a generous free tier).

---

## 2. Build the SPA locally

The Vite config reads `PORT` and `BASE_PATH` from the environment **even for a
build**, so both must be set. For a site served at the domain root, use `/`.

```bash
# from the repo root
pnpm install

PORT=5173 BASE_PATH=/ pnpm --filter @workspace/character-viewer build
```

Output lands in `artifacts/character-viewer/dist/public/`.

> Sanity-check that the symlinked assets were copied into the build:
> ```bash
> ls artifacts/character-viewer/dist/public/anims/baked | head
> ls artifacts/character-viewer/dist/public/assets
> ```
> If `anims/` is empty, your build environment didn't follow the
> `public/anims` symlink — copy it manually before deploying:
> `cp -RL artifacts/character-viewer/public/anims artifacts/character-viewer/dist/public/anims`

---

## 3. Create the R2 bucket and upload assets

```bash
# create a bucket (skip if you already use the live `grudge-assets` bucket)
wrangler r2 bucket create grudge-assets
```

**Recommended — the bundled parallel uploader** (`scripts/src/upload-r2.ts`).
It walks the built `dist/public/assets`, `dist/public/anims`, and
`dist/public/models-glb` trees, follows the `anims` symlink, sets content types +
immutable cache headers, and uploads in parallel over R2's S3-compatible API.
The **R2 key equals the URL path** the
app requests (e.g. `anims/baked/idle.json`), so the `_worker.js` mapping works
with zero app changes. Create an R2 API token (Cloudflare dashboard → R2 → Manage
API Tokens) and run:

```bash
# from the repo root, after the build in step 2
R2_ACCOUNT_ID=<your-account-id> \
R2_ACCESS_KEY_ID=<r2-token-key-id> \
R2_SECRET_ACCESS_KEY=<r2-token-secret> \
pnpm --filter @workspace/scripts run upload-r2
# R2_BUCKET defaults to `grudge-assets`; set it to override.
```

> Optional env: `ASSET_ROOT` (defaults to the built `dist/public`),
> `R2_CONCURRENCY` (defaults to 8).

**Alternative — a pure wrangler loop** (no S3 token needed; slower, serial):

```bash
cd artifacts/character-viewer/dist/public
for f in $(find assets anims models-glb -type f); do
  wrangler r2 object put "grudge-assets/$f" --file "$f"
done
```

> Re-run this whenever you add or re-bake animations. R2 charges for storage +
> writes only; reads via a custom domain are free of per-request egress fees.

---

## 4. Make the assets reachable at `/assets/*` and `/anims/*`

The app requests assets with **root-relative** paths (`/anims/baked/idle.json`,
`/assets/barbarians/...`). To keep those URLs working with zero code changes,
serve the R2 bucket from the **same domain** as the Pages site, mounted at those
prefixes. Use a tiny Pages Function (Worker) with an R2 binding.

Both files are **already committed in the repo** — you don't need to write them:

- `artifacts/character-viewer/public/_worker.js` — Vite copies it verbatim into
  `dist/public/_worker.js` on every build, putting Pages in advanced mode. It
  routes `/assets/*`, `/anims/*`, and `/models-glb/*` to the R2 binding and falls
  through to the static SPA for everything else.
- `artifacts/character-viewer/wrangler.toml` — binds the `grudge-assets`
  bucket as `ASSETS_BUCKET` and sets `pages_build_output_dir = "dist/public"`.

For reference, the worker is:

```js
// Serves the SPA from Pages assets, but routes /assets/*, /anims/*, /models-glb/* to R2.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (
      url.pathname.startsWith("/assets/") ||
      url.pathname.startsWith("/anims/") ||
      url.pathname.startsWith("/models-glb/")
    ) {
      const key = url.pathname.slice(1); // strip leading "/"
      const obj = await env.ASSETS_BUCKET.get(key);
      if (!obj) return new Response("Not found", { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set("etag", obj.httpEtag);
      headers.set("cache-control", "public, max-age=31536000, immutable");
      return new Response(obj.body, { headers });
    }
    // fall through to the static Pages asset (the SPA)
    return env.ASSETS.fetch(request);
  },
};
```

> **Simpler alternative (no Worker):** make the R2 bucket public on its own
> subdomain (e.g. `assets.yourdomain.com`) and point the app at that origin. For
> the **viewer** itself this is still a small code change (the viewer's own
> `animations.ts` / `races.ts` / `weapons.ts` use root-relative paths). For the
> **`grudge-game` 3D world**, the asset base is already wired and configurable —
> see [§7 below](#7-the-3d-world-grudge-game-asset-host-dependency). The Worker
> approach above avoids touching the viewer code, so it stays recommended for the
> viewer.

---

## 5. Deploy to Pages

```bash
cd artifacts/character-viewer
wrangler pages deploy dist/public --project-name toon-rts-character-viewer
```

The first run creates the Pages project. Wrangler prints a
`*.pages.dev` URL. Add a custom domain in the Cloudflare dashboard
(**Workers & Pages → your project → Custom domains**) if you want a branded URL.

---

## 6. Updating later

- **Code change only:** rebuild (step 2) + `wrangler pages deploy` (step 5).
- **New / re-baked animations:** re-upload to R2 (step 3). No Pages redeploy needed.

---

## 7. The 3D world (`grudge-game`): asset host dependency

The playable world at **`grudge-game` `/world`** does **not** ship its own
character assets. It loads the race FBX models, body-atlas textures, and baked
animation clips from the **same `/assets/*` and `/anims/*` files** described
above — the ones physically served by the **`character-viewer`** artifact.

- **In dev (this repo):** the shared proxy routes `/assets` and `/anims` to
  `character-viewer`, so **`character-viewer` must be running** for `/world` to
  load characters. If it isn't, the world shows a clear amber warning banner
  (and a console error) instead of a silent empty scene.
- **Deployed standalone:** if you ever host `grudge-game` on its own origin
  (separate from the viewer / asset host), those root-relative paths will 404.
  Point the world at the host that actually serves the assets by setting one
  build-time env var:

  ```bash
  # the origin (or origin+path) that serves /assets and /anims
  VITE_ASSET_BASE=https://assets.yourdomain.com \
  PORT=5173 BASE_PATH=/ pnpm --filter @workspace/grudge-game build
  ```

  `VITE_ASSET_BASE` is consumed at startup (`src/main.tsx` →
  `setAssetBase()` from `@workspace/character-kit`). Every model/texture/clip URL
  the kit builds is then prefixed with it via `resolveAssetUrl`. Leave it unset
  to keep the default root-relative behavior (same-origin / dev proxy).

  The simplest setup is to serve the world from the **same origin** as the
  viewer's R2-backed assets (the §4 Worker already maps `/assets` + `/anims`),
  in which case no `VITE_ASSET_BASE` is needed.

---

## ARPG game (Vercel)

The TPS lab (`@workspace/arpg-game`) deploys as its **own** Vercel project under
team **grudgenexus** (not Cloudflare Pages). Live:
[arpg-game-grudgenexus.vercel.app](https://arpg-game-grudgenexus.vercel.app/).

```bash
# from repo root — same env as vercel.json
BASE_PATH=/ VITE_ASSET_BASE= pnpm --filter @workspace/arpg-game run build
# output: artifacts/arpg-game/dist/public
```

**vercel.json:** `installCommand` + monorepo filter build; rewrites `/assets` and
`/anims` to R2; SPA fallback. Weapons/heavy/course/danger pack are **bundled**
(same-origin prefixes in `main.tsx`).

**Data:** no combat server DB. Catalog + localStorage; optional ObjectStore
`master-items.json` for item icons only.

**Ship gate (must pass before promote):**

```bash
pnpm --filter @workspace/arpg-game run typecheck
pnpm --filter @workspace/arpg-game run test:course   # 129 checks
BASE_PATH=/ VITE_ASSET_BASE= pnpm --filter @workspace/arpg-game run build
```

**Canonical runtime rules** (guns spin if violated — see
`artifacts/arpg-game/README.md`):

1. `ArpgAnimDirector.update(dt)` advances the shared `AnimationMixer` every frame.  
2. Weapons parent to the **right** hand — never apply per-frame right wrist roll.  
3. Post-mixer only: support-hand grip IK + left wrist roll + absolute attach pose.  
4. Tuner key `arpg-weapon-tuner:v7` reseeds attach from the weapons catalog on load.

Branch push (`feat/gameplay-modes-weapon-pose` or `main`) triggers Vercel when
the project is linked to this monorepo path. Details:
[updates/arpg-ship-ready.md](./updates/arpg-ship-ready.md).

---

## Troubleshooting

- **Blank page / 404 on assets:** the site is served from a subpath, not the
  root. Rebuild with `BASE_PATH=/your-subpath/` and redeploy, or host at the
  domain root.
- **ARPG guns spin on equip:** mixer not updating, or right-hand wrist roll
  non-zero — see `artifacts/arpg-game/README.md` and
  `.agents/memory/arpg-weapon-mixer-grip.md`.
- **Animations 404:** the R2 key doesn't match the requested path. Keys must be
  exactly `anims/...` and `assets/...` (no leading slash, no extra folder).
- **`PORT environment variable is required`:** you ran the build without `PORT=...`
  set — it's required by `vite.config.ts`. See step 2.
- **Assets missing from `dist/public`:** the `public/anims` symlink wasn't
  followed during build — copy with `cp -RL` (see step 2 note).
