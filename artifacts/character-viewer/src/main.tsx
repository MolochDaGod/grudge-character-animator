import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { installAssetPipeline, preloadDefaultRace } from "./config/assets";
import { bootstrapFleetAuth } from "./lib/fleetAuth";
import { persistEra, readEraFromUrl } from "./lib/gameEras";
import { persistReturnToFromUrl } from "./lib/returnTo";

installAssetPipeline();
bootstrapFleetAuth();
persistEra(readEraFromUrl());
persistReturnToFromUrl();

createRoot(document.getElementById("root")!).render(<App />);

preloadDefaultRace();
