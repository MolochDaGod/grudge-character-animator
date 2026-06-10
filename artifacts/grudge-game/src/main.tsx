import { createRoot } from "react-dom/client";
import { setAssetBase } from "@workspace/character-kit";
import { setBaseUrl } from "@workspace/api-client-react";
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

// The 3D world (/world) loads character models, textures, and baked animation
// clips from `/assets/*` and `/anims/*`. grudge-game bundles none of those
// itself; they live in the Cloudflare R2 bucket `grudge-assets`, served (public,
// CORS *) via the custom domain below. Defaulting to it decouples the world and
// codex from the character-viewer artifact being reachable behind the dev proxy
// — so they work whether or not the viewer is running, and when grudge-game is
// deployed standalone. Override with VITE_ASSET_BASE (e.g. "" for root-relative
// same-origin/proxy assets in local dev).
const DEFAULT_ASSET_BASE = "https://assets.grudge-studio.com";
setAssetBase(import.meta.env.VITE_ASSET_BASE ?? DEFAULT_ASSET_BASE);

createRoot(document.getElementById("root")!).render(<App />);
