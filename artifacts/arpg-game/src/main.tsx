import { createRoot } from "react-dom/client";
import { setAssetBase, setSameOriginPrefixes } from "@workspace/character-kit";
import App from "./App";
import "./index.css";

// Resolve the asset host: explicit override wins, else the build-time default
// (serve → "" same-origin via the proxy → character-viewer serves /assets;
// build → the grudge-assets R2 bucket). Mirrors grudge-game.
setAssetBase(import.meta.env.VITE_ASSET_BASE ?? __GRUDGE_ASSET_BASE_DEFAULT__);

// Weapon meshes + WW2 soldier body atlas are bundled in this deploy (see
// scripts/copy-bundled-assets.mjs) because they are not yet on the R2 CDN.
// Everything else (Heavy model, anim clips, race FBX) still loads from R2.
setSameOriginPrefixes([
  "/assets/grudges/weapons",
  "/assets/grudges/ww2",
  "/assets/grudges/heavy",
  "/assets/grudges/squad",
  "/assets/grudges/course",
]);

createRoot(document.getElementById("root")!).render(<App />);
