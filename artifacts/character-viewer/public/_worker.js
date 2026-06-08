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
    // Everything else: serve the SPA from Pages static assets.
    return env.ASSETS.fetch(request);
  },
};
