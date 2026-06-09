import { createRoot } from "react-dom/client";
import { setAssetBase } from "@workspace/character-kit";
import App from "./App";
import "./index.css";
import "./styles/kit.css";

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
