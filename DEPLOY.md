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
# create a bucket
wrangler r2 bucket create toon-rts-assets

# upload the asset trees (run from the built output so paths match the app)
cd artifacts/character-viewer/dist/public

# assets/  -> bucket
wrangler r2 object put toon-rts-assets/ --recursive --file ./assets   # see note below
```

`wrangler r2 object put` does not take a directory in all versions. The reliable
cross-version approach is a small upload loop that preserves the relative path
(the **R2 key must equal the URL path** the app requests, e.g.
`anims/baked/idle.json`):

```bash
cd artifacts/character-viewer/dist/public
for f in $(find assets anims -type f); do
  wrangler r2 object put "toon-rts-assets/$f" --file "$f"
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

Create `artifacts/character-viewer/dist/public/_worker.js` *before* deploying (or
keep it in a `functions/` dir — see Cloudflare docs):

```js
// Serves the SPA from Pages assets, but routes /assets/* and /anims/* to R2.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/anims/")) {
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

Bind the bucket in `artifacts/character-viewer/wrangler.toml`:

```toml
name = "toon-rts-character-viewer"
pages_build_output_dir = "dist/public"
compatibility_date = "2024-11-01"

[[r2_buckets]]
binding = "ASSETS_BUCKET"
bucket_name = "toon-rts-assets"
```

> **Simpler alternative (no Worker):** make the R2 bucket public on its own
> subdomain (e.g. `assets.yourdomain.com`) and prefix the asset URLs in the app
> with that origin. This needs a one-line code change — an asset-base prefix in
> `animations.ts` / `races.ts` / `weapons.ts` — which is **not currently wired**.
> The Worker approach above avoids touching the app code, so it's recommended.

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

## Troubleshooting

- **Blank page / 404 on assets:** the site is served from a subpath, not the
  root. Rebuild with `BASE_PATH=/your-subpath/` and redeploy, or host at the
  domain root.
- **Animations 404:** the R2 key doesn't match the requested path. Keys must be
  exactly `anims/...` and `assets/...` (no leading slash, no extra folder).
- **`PORT environment variable is required`:** you ran the build without `PORT=...`
  set — it's required by `vite.config.ts`. See step 2.
- **Assets missing from `dist/public`:** the `public/anims` symlink wasn't
  followed during build — copy with `cp -RL` (see step 2 note).
