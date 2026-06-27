import { createRoot } from "react-dom/client";
import { setAppBasePath, setAssetBase, setSameOriginPrefixes } from "@workspace/character-kit";
import App from "./App";
import "./index.css";

// Resolve the asset host: explicit override wins, else the build-time default
// (serve → "" same-origin via the proxy → character-viewer serves /assets;
// build → the grudge-assets R2 bucket). Mirrors grudge-game.
setAssetBase(import.meta.env.VITE_ASSET_BASE ?? __GRUDGE_ASSET_BASE_DEFAULT__);
// Subpath deploys (dev default /arpg-game/) need BASE_URL on bundled assets.
setAppBasePath(import.meta.env.BASE_URL);

// Bundled subtrees (see copy-bundled-assets.mjs + stage-danger-assets.mjs).
// Prefixes must be narrow — do NOT use /assets/grudges/heavy or parkour/rifle
// clips would 404 on Vercel instead of loading from R2.
setSameOriginPrefixes([
  "/assets/grudges/weapons",
  "/assets/grudges/ww2",
  "/assets/grudges/heavy/heavy.fbx",
  "/assets/grudges/heavy/anim/knockout",
  "/assets/grudges/heavy/anim/extra",
  "/assets/grudges/squad",
  "/assets/grudges/course",
  "/assets/danger",
]);

createRoot(document.getElementById("root")!).render(<App />);
