import { createRoot } from "react-dom/client";
import { setAssetBase } from "@workspace/character-kit";
import App from "./App";
import "./index.css";

// Resolve the asset host: explicit override wins, else the build-time default
// (serve → "" same-origin via the proxy → character-viewer serves /assets;
// build → the grudge-assets R2 bucket). Mirrors grudge-game.
setAssetBase(import.meta.env.VITE_ASSET_BASE ?? __GRUDGE_ASSET_BASE_DEFAULT__);

createRoot(document.getElementById("root")!).render(<App />);
