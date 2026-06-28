// Cloudflare Pages advanced-mode Worker for the character-viewer.
//
// Serves the static SPA from Pages assets, but routes the large static trees
// /assets/* and /anims/* to the bound R2 bucket. The R2 object key equals the
// request path with the leading slash stripped (e.g. "anims/baked/idle.json"),
// which is exactly how scripts/src/upload-r2.ts keys each object — so no app
// code changes are needed.
//
// Bindings (see wrangler.toml):
//   ASSETS_BUCKET  R2 bucket holding assets/** + anims/** + models-glb/**
//   ASSETS         Pages static-asset fetcher (provided automatically)
//
// Lightweight UI art ships in the Pages bundle (see vite.config KEEP_UNDER_ASSETS).
// Those paths must be served from ASSETS first — NOT proxied wholesale to R2.
const UI_ASSET_PREFIXES = [
  "assets/emblems/",
  "assets/class-emblems/",
  "assets/ui/",
  "assets/skills/",
  "assets/tools/",
];

function isBundledUiAsset(pathname) {
  const key = pathname.startsWith("/") ? pathname.slice(1) : pathname;
  if (UI_ASSET_PREFIXES.some((p) => key.startsWith(p))) return true;
  return key.startsWith("assets/") && key.endsWith(".json");
}

function isR2BackedPath(pathname) {
  return (
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/anims/") ||
    pathname.startsWith("/models-glb/")
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (isBundledUiAsset(url.pathname)) {
      return env.ASSETS.fetch(request);
    }

    if (isR2BackedPath(url.pathname)) {
      const key = url.pathname.slice(1); // strip leading "/"
      const obj = await env.ASSETS_BUCKET.get(key);
      if (!obj) return new Response("Not found", { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set("etag", obj.httpEtag);
      headers.set("cache-control", "public, max-age=31536000, immutable");
      return new Response(obj.body, { headers });
    }

    // Everything else: serve the SPA from Pages static assets.
    return env.ASSETS.fetch(request);
  },
};
