import { createRoot } from "react-dom/client";
import { setAppBasePath, setAssetBase, setSameOriginPrefixes } from "@workspace/character-kit";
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
setAppBasePath(import.meta.env.BASE_URL);
// Bundled subtrees ship in the deploy bundle; everything else loads from assetBase (R2).
setSameOriginPrefixes(["/assets/grudges/weapons", "/assets/world"]);

// In-world World Agent (/world chat panel). Brain = Cloudflare grudge-worker
// (Gemini + deterministic fallback). Set VITE_AI_WORKER_BASE (preferred) or
// VITE_AI_BASE to the bare worker origin — client appends /api/ai.
// Unset → local keyword planner only (still proposes previewable actions).
const aiBase =
  import.meta.env.VITE_AI_WORKER_BASE ?? import.meta.env.VITE_AI_BASE;
if (aiBase) setAiBase(aiBase);

createRoot(document.getElementById("root")!).render(<App />);
