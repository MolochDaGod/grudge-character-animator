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

const GAME_DATA = "https://grudge-api-production-0d46.up.railway.app";
const AUTH_GATEWAY = "https://id.grudge-studio.com";
const IDENTITY_API = "https://api.grudge-studio.com";
const ASSET_CDN = "https://assets.grudge-studio.com";
const AI_GATEWAY = "https://ai.grudge-studio.com";

const RAILWAY_AUTH = new Set([
  "puter", "login", "register", "me", "verify", "session/exchange", "grudge-bridge", "guest",
]);

function proxyTo(origin, request, pathOverride) {
  const src = new URL(request.url);
  const dst = new URL(pathOverride ?? src.pathname + src.search, origin);
  return fetch(new Request(dst, request));
}

async function proxyApi(request) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path.startsWith("/api/assets/")) {
    return proxyTo(ASSET_CDN, request, path.replace("/api/assets", "") + url.search);
  }

  if (path === "/api/characters" || path.startsWith("/api/characters/")) {
    return proxyTo(GAME_DATA, request);
  }
  if (path.startsWith("/api/wallet/") || path.startsWith("/api/account") || path.startsWith("/api/inventory/") || path.startsWith("/api/party/")) {
    return proxyTo(GAME_DATA, request);
  }

  if (path.startsWith("/api/auth/")) {
    const segment = path.slice("/api/auth/".length).split("/")[0];
    if (RAILWAY_AUTH.has(segment)) return proxyTo(GAME_DATA, request);
    if (segment === "session" && path.includes("/exchange")) {
      return proxyTo(IDENTITY_API, request);
    }
    return proxyTo(AUTH_GATEWAY, request, path.replace("/api/auth", "/auth") + url.search);
  }

  if (path.startsWith("/api/ai/")) {
    return proxyTo(AI_GATEWAY, request, path.replace("/api/ai", "") + url.search);
  }

  // Admin UI historically sent only x-admin-password; The-ENGINE expects JSON { passcode }.
  // Bridge both so Unlock works without a full SPA rebuild.
  if (path === "/api/admin/login" && request.method === "POST") {
    const headers = new Headers(request.headers);
    const headerPw =
      headers.get("x-admin-password") || headers.get("x-admin-passcode") || "";
    let bodyText = "";
    try {
      bodyText = await request.text();
    } catch {
      bodyText = "";
    }
    let passcode = "";
    if (bodyText) {
      try {
        const parsed = JSON.parse(bodyText);
        if (parsed && typeof parsed.passcode === "string") passcode = parsed.passcode.trim();
      } catch {
        /* ignore non-JSON body */
      }
    }
    if (!passcode && headerPw) passcode = headerPw.trim();
    const outHeaders = new Headers(headers);
    outHeaders.set("Content-Type", "application/json");
    outHeaders.delete("content-length");
    const dst = new URL(path + url.search, IDENTITY_API);
    return fetch(dst.toString(), {
      method: "POST",
      headers: outHeaders,
      body: JSON.stringify({ passcode }),
    });
  }

  if (path.startsWith("/api/")) {
    return proxyTo(IDENTITY_API, request);
  }

  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      const proxied = await proxyApi(request);
      if (proxied) return proxied;
    }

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
