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

// Bundled subtrees ship in the Vercel deploy bundle (weapons, danger, parkour,
// knockout, course). With VITE_ASSET_BASE="" the rest proxy to R2 via vercel.json.
setSameOriginPrefixes([
  "/anims/baked/magic/standing-1h",
  "/anims/baked/magic/standing-2h",
  "/anims/baked/longbow/standing-draw-arrow",
  "/assets/grudges/weapons",
  "/assets/grudges/ww2",
  "/assets/grudges/heavy/heavy.fbx",
  "/assets/grudges/heavy/anim/knockout",
  "/assets/grudges/heavy/anim/extra",
  "/assets/grudges/heavy/anim/parkour",
  "/assets/grudges/heavy/anim/shotgun",
  "/assets/grudges/heavy/anim/bow",
  "/assets/grudges/heavy/anim/rifle",
  "/assets/grudges/course",
  "/assets/danger",
]);

createRoot(document.getElementById("root")!).render(<App />);
