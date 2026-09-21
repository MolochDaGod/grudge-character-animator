import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setAssetBase } from "@workspace/character-kit";
import App from "./App";
import "./index.css";
import { installAssetPipeline, preloadDefaultRace, ASSET_BASE } from "./config/assets";
import { bootstrapFleetAuth } from "./lib/fleetAuth";
import { persistEra, readEraFromUrl } from "./lib/gameEras";
import { persistReturnToFromUrl } from "./lib/returnTo";

installAssetPipeline();
setAssetBase(ASSET_BASE);
bootstrapFleetAuth();
persistEra(readEraFromUrl());
persistReturnToFromUrl();

/** Required by FoundryCombatHud / PlayHudStudio (useQuery for ObjectStore feeds). */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={queryClient}>
    <App />
  </QueryClientProvider>,
);

preloadDefaultRace();

