import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { installAssetPipeline, preloadDefaultRace } from "./config/assets";

installAssetPipeline();

createRoot(document.getElementById("root")!).render(<App />);

preloadDefaultRace();
