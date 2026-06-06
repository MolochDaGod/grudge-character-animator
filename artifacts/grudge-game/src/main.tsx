import { createRoot } from "react-dom/client";
import { setAssetBase } from "@workspace/character-kit";
import App from "./App";
import "./index.css";
import "./styles/kit.css";

// The 3D world (/world) loads character models, textures, and baked animation
// clips from `/assets/*` and `/anims/*`, which are physically served by the
// character-viewer artifact (mounted at `/`). In dev that works through the
// shared proxy (character-viewer must be running). If grudge-game is ever
// deployed/served on its own, set VITE_ASSET_BASE to the absolute origin that
// serves those files (e.g. the character-viewer Pages/R2 host) so the world can
// still reach its assets. Empty/undefined keeps the existing root-relative
// behavior.
setAssetBase(import.meta.env.VITE_ASSET_BASE ?? "");

createRoot(document.getElementById("root")!).render(<App />);
