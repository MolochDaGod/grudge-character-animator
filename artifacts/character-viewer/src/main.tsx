import { createRoot } from "react-dom/client";
import { setBaseUrl } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";
import { installAssetPipeline, preloadDefaultRace, uiAssetUrl } from "./config/assets";
import { consumeGrudgeAuthFromUrl, ensureFleetSession, installGrudgeSsoListener } from "./lib/fleetAuth";
import { readEraFromUrl, persistEra } from "./lib/gameEras";

// Durable backend (api-server) base URL. In dev the API is reached same-origin
// via the shared proxy at `/api`, so no base is set. To point this lab at a
// standalone backend (e.g. the Railway api-server), set VITE_API_BASE to the
// bare origin at build time. Do NOT append "/api" — the generated client paths
// already include it. No-op when unset (degrades to same-origin).
const apiBase = import.meta.env.VITE_API_BASE;
if (apiBase) setBaseUrl(apiBase);

installAssetPipeline();
consumeGrudgeAuthFromUrl();
installGrudgeSsoListener();
void ensureFleetSession();
persistEra(readEraFromUrl());

// CSS border-image cannot call assetUrl() — inject CDN paths at boot.
const root = document.documentElement;
root.style.setProperty("--rpg-panel-frame", `url("${uiAssetUrl("/assets/ui/panel-frame.png")}")`);
root.style.setProperty("--rpg-btn-frame", `url("${uiAssetUrl("/assets/ui/btn-frame.png")}")`);

createRoot(document.getElementById("root")!).render(<App />);

preloadDefaultRace();
