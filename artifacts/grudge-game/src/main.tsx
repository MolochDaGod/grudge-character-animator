import { createRoot } from "react-dom/client";
import { setAssetBase, setSameOriginPrefixes } from "@workspace/character-kit";
import { setAuthTokenGetter, setBaseUrl } from "@workspace/api-client-react";
import { getPuterAuthToken } from "./lib/puter";
import { setAiBase } from "./pages/world/aiClient";
import App from "./App";
import "./index.css";
import "./styles/kit.css";

// Durable backend (api-server) base URL. In dev/standard deploys the API is
// reached same-origin via the shared proxy at `/api`, so no base is set. To
// point grudge-game at a standalone backend (e.g. the Railway-deployed
// api-server, see artifacts/api-server/RAILWAY_DEPLOY.md), set
// VITE_API_BASE=https://<service>.up.railway.app at build time. Do NOT append
// "/api" — the generated client paths already include it (double /api 404s).
const apiBase = import.meta.env.VITE_API_BASE;
if (apiBase) setBaseUrl(apiBase);

// Attach Puter session token so durable saves/skills hit authenticated api-server routes.
setAuthTokenGetter(getPuterAuthToken);

// The 3D world (/world) loads character models, textures, and baked animation
// clips from `/assets/*` and `/anims/*`. grudge-game bundles none of those
// itself. The default host is injected by vite.config.ts (`__GRUDGE_ASSET_BASE_DEFAULT__`)
// keyed off the Vite `command`:
//   - dev/preview (`serve`)  → "" (root-relative; served same-origin by
//     character-viewer behind the shared proxy, which has ALL ~507 baked clips
//     locally — the R2 bucket only holds whatever has been uploaded).
//   - standalone build       → the grudge-assets R2 bucket
//     (https://assets.grudge-studio.com, public + CORS *), so the world/codex
//     work when grudge-game is deployed on its own.
// VITE_ASSET_BASE overrides either default at build/runtime.
declare const __GRUDGE_ASSET_BASE_DEFAULT__: string;
setAssetBase(import.meta.env.VITE_ASSET_BASE ?? __GRUDGE_ASSET_BASE_DEFAULT__);
// Weapon meshes may be missing from R2 until upload-grudges-r2 runs — when
// character-viewer is behind the same origin (dev proxy), they resolve locally.
setSameOriginPrefixes(["/assets/grudges/weapons"]);

// In-world AI assistant brain (/world chat panel). The brain is a separate
// Cloudflare Worker (Gemini-backed; see cloudflare/grudge-worker) that the user
// deploys with their own creds. Point grudge-game at it with VITE_AI_BASE (the
// bare worker origin, e.g. https://grudge-worker.<acct>.workers.dev — the client
// appends /api/ai). When unset the chat panel degrades gracefully and explains
// how to enable it (no AI calls are attempted).
const aiBase = import.meta.env.VITE_AI_BASE;
if (aiBase) setAiBase(aiBase);

createRoot(document.getElementById("root")!).render(<App />);
