// ADMIN_GATE_VERSION 20260731120000
// SCENE_CACHE_PURGE 20260731-p4cam2
// Cloudflare Pages advanced-mode Worker for the character-viewer.
//
// Serves the static SPA from Pages assets, but routes the large static trees
// /assets/* and /anims/* to the bound R2 bucket. The R2 object key equals the
// request path with the leading slash stripped (e.g. "anims/baked/idle.json"),
// which is exactly how scripts/src/upload-r2.ts keys each object â€” so no app
// code changes are needed.
//
// Bindings (see wrangler.toml):
//   ASSETS_BUCKET  R2 bucket holding assets/** + anims/** + models-glb/**
//   ASSETS         Pages static-asset fetcher (provided automatically)
//
// Lightweight UI art ships in the Pages bundle (see vite.config KEEP_UNDER_ASSETS).
// Those paths must be served from ASSETS first â€” NOT proxied wholesale to R2.
// UI art + modular world kit (incl. pirate-lords) ship in the Pages zip
// (vite KEEP_UNDER_ASSETS). Serve from ASSETS first - R2 may not have them.
const BUNDLED_ASSET_PREFIXES = [
  "assets/emblems/",
  "assets/class-emblems/",
  "assets/ui/",
  "assets/skills/",
  "assets/tools/",
  "assets/world/",
];

function isBundledUiAsset(pathname) {
  const key = pathname.startsWith("/") ? pathname.slice(1) : pathname;
  if (BUNDLED_ASSET_PREFIXES.some((p) => key.startsWith(p))) return true;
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
const ASSET_CDN = "https://assets.grudge-studio.com";
const AI_GATEWAY = "https://ai.grudge-studio.com";

// Railway owns game data + auth implementation (fleet SSOT).
const RAILWAY_AUTH = new Set([
  "puter", "login", "register", "me", "verify", "session", "grudge-bridge", "guest",
  "refresh", "logout", "discord", "wallet", "phone",
]);

function proxyTo(origin, request, pathOverride) {
  const src = new URL(request.url);
  const dst = new URL(pathOverride ?? src.pathname + src.search, origin);
  // Clone preserves method, headers (Authorization), body, credentials semantics.
  return fetch(new Request(dst.toString(), request));
}

async function proxyApi(request) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path.startsWith("/api/assets/")) {
    return proxyTo(ASSET_CDN, request, path.replace("/api/assets", "") + url.search);
  }

  // Game data SSOT — Railway Postgres (characters, account bag, island, inventory)
  if (
    path === "/api/characters" ||
    path.startsWith("/api/characters/") ||
    path === "/api/account" ||
    path.startsWith("/api/account/") ||
    path.startsWith("/api/inventory/") ||
    path.startsWith("/api/party/") ||
    path.startsWith("/api/wallet/") ||
    path.startsWith("/api/island") ||
    path.startsWith("/api/islands/") ||
    path.startsWith("/api/professions/") ||
    path.startsWith("/api/nfts/") ||
    path.startsWith("/api/uuid/") ||
    path === "/api/health" ||
    path.startsWith("/api/health/")
  ) {
    return proxyTo(GAME_DATA, request);
  }

  if (path.startsWith("/api/auth/")) {
    const rest = path.slice("/api/auth/".length);
    const segment = rest.split("/")[0];
    if (RAILWAY_AUTH.has(segment) || rest.startsWith("session/")) {
      return proxyTo(GAME_DATA, request);
    }
    // Other auth UI routes → Grudge ID gateway
    return proxyTo(AUTH_GATEWAY, request, path.replace("/api/auth", "/auth") + url.search);
  }

  if (path.startsWith("/api/ai/")) {
    return proxyTo(AI_GATEWAY, request, path.replace("/api/ai", "") + url.search);
  }

  // Studio admin gate — password is ALWAYS admin123 (fleet SSOT, edge-local).
  const STUDIO_ADMIN_PASSWORD = "admin123";

  function extractAdminPasscode(request, bodyText) {
    const headerPw =
      request.headers.get("x-admin-password") ||
      request.headers.get("x-admin-passcode") ||
      "";
    let passcode = "";
    if (bodyText) {
      try {
        const parsed = JSON.parse(bodyText);
        if (parsed && typeof parsed.passcode === "string") passcode = parsed.passcode.trim();
        else if (parsed && typeof parsed.password === "string") passcode = parsed.password.trim();
      } catch {
        /* ignore non-JSON */
      }
    }
    if (!passcode && headerPw) passcode = headerPw.trim();
    return passcode;
  }

  if (path === "/api/admin/login" && request.method === "POST") {
    let bodyText = "";
    try {
      bodyText = await request.text();
    } catch {
      bodyText = "";
    }
    const passcode = extractAdminPasscode(request, bodyText);
    if (passcode === STUDIO_ADMIN_PASSWORD) {
      return new Response(
        JSON.stringify({ ok: true, authenticated: true, passcode: STUDIO_ADMIN_PASSWORD }),
        {
          status: 200,
          headers: {
            "content-type": "application/json",
            "cache-control": "no-store",
          },
        },
      );
    }
    return new Response(JSON.stringify({ ok: false, error: "Invalid admin password." }), {
      status: 401,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }

  // Soft-auth other admin routes when password is correct so UI is usable in prod.
  if (path.startsWith("/api/admin/") && path !== "/api/admin/login") {
    const headerPw =
      request.headers.get("x-admin-password") ||
      request.headers.get("x-admin-passcode") ||
      "";
    if (headerPw && headerPw !== STUDIO_ADMIN_PASSWORD) {
      return new Response(JSON.stringify({ error: "Invalid admin password." }), {
        status: 401,
        headers: { "content-type": "application/json" },
      });
    }
    // Stub empty pipeline data â€” production Pages has no writable FS.
    if (path.endsWith("/scan") || path.endsWith("/clips")) {
      return new Response(JSON.stringify({ clips: [], ok: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (path.endsWith("/content") && request.method === "GET") {
      return new Response(JSON.stringify({ ok: true, content: null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (path.endsWith("/verify")) {
      return new Response(JSON.stringify({ ok: true, checks: [] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response(
      JSON.stringify({
        ok: true,
        note: "Admin unlocked (admin123). Pipeline mutations require local api-server.",
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  }

  // Default remaining /api/* to Railway game data.
  if (path.startsWith("/api/")) {
    return proxyTo(GAME_DATA, request);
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

    const path = url.pathname;
    const isWorldSceneAsset =
      path.startsWith("/assets/world/") &&
      (path.endsWith(".glb") ||
        path.endsWith(".gltf") ||
        path.endsWith(".bin") ||
        path.endsWith(".json") ||
        path.includes(".glb?") ||
        path.includes(".json?"));

    // World/scene GLBs stick forever under immutable CDN — short-cache + revalidate
    if (isBundledUiAsset(url.pathname) || (path.startsWith("/assets/world/") && !isR2BackedPath(path))) {
      const assetRes = await env.ASSETS.fetch(request);
      if (isWorldSceneAsset || path.startsWith("/assets/world/airship/")) {
        const headers = new Headers(assetRes.headers);
        headers.set("cache-control", "public, max-age=60, must-revalidate");
        headers.set("cdn-cache-control", "max-age=60, must-revalidate");
        headers.set("x-grudge-scene-cache", "20260731-p4cam2");
        return new Response(assetRes.body, {
          status: assetRes.status,
          statusText: assetRes.statusText,
          headers,
        });
      }
      return assetRes;
    }

    if (isR2BackedPath(url.pathname)) {
      // Pathname has no query; keep key clean for R2
      const key = path.startsWith("/") ? path.slice(1) : path;
      const obj = await env.ASSETS_BUCKET.get(key);
      if (!obj) return new Response("Not found", { status: 404 });
      const headers = new Headers();
      obj.writeHttpMetadata(headers);
      headers.set("etag", obj.httpEtag);
      if (isWorldSceneAsset || path.startsWith("/assets/world/")) {
        headers.set("cache-control", "public, max-age=60, must-revalidate");
        headers.set("cdn-cache-control", "max-age=60, must-revalidate");
        headers.set("x-grudge-scene-cache", "20260731-p4cam2");
      } else {
        headers.set("cache-control", "public, max-age=31536000, immutable");
      }
      return new Response(obj.body, { headers });
    }

    // SPA shell + client routes — no-cache so deploys purge sticky HTML/worker refs.
    const assetRes = await env.ASSETS.fetch(request);
    const isHtmlShell =
      path === "/" ||
      path === "/index.html" ||
      path === "/foundry" ||
      path === "/roster" ||
      path === "/viewer" ||
      path === "/admin" ||
      path === "/retarget-lab" ||
      (!path.includes(".") && !path.startsWith("/assets/") && !path.startsWith("/anims/") && !path.startsWith("/bundle/"));
    // Hashed JS/CSS under /bundle can stay cached; index.html must never stick
    const isEntryJs =
      path === "/bundle/index.js" ||
      /\/bundle\/index-[A-Za-z0-9_-]+\.js$/.test(path);

    if (isHtmlShell) {
      const headers = new Headers(assetRes.headers);
      headers.set("cache-control", "no-store, no-cache, must-revalidate");
      headers.set("pragma", "no-cache");
      headers.set("cdn-cache-control", "no-store");
      headers.set("clear-site-data", '"cache"');
      headers.set("x-grudge-deploy", "20260731-p4cam2");
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }

    if (isEntryJs) {
      const headers = new Headers(assetRes.headers);
      // Hashed filenames are unique per deploy; still revalidate aggressively after purge
      headers.set("cache-control", "public, max-age=300, must-revalidate");
      headers.set("cdn-cache-control", "max-age=60, must-revalidate");
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }

    return assetRes;
  },
};

