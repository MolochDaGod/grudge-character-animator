import { lazy, Suspense, useEffect } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { bootstrapFleetAuth } from "@/lib/grudgeAuth";
import { useAuthStore } from "@/state/authStore";
import { useCharacterTruthStore } from "@/state/characterTruthStore";
import { ensureHeroStarterGear } from "@/lib/hydrateStarterGear";
import { usePanelStore } from "@/state/panelStore";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import { GlobalGbuxWallet } from "@/components/wallet/GlobalGbuxWallet";
import "@/styles/hud-tokens.css";
import { FoundryProvider } from "@/pages/foundry/foundryStore";
import { prefetchWorldPage } from "@/lib/prefetchWorld";
import NotFound from "@/pages/not-found";

// Route-level code splitting: each page is a separate chunk fetched on demand.
// This keeps the heavy 3D code (Three.js / R3F / Rapier, used only by /world)
// out of the initial bundle so the codex pages load light and fast.
const Overview = lazy(() => import("@/pages/Overview"));
const Classes = lazy(() => import("@/pages/Classes"));
const Weapons = lazy(() => import("@/pages/Weapons"));
const Animations = lazy(() => import("@/pages/Animations"));
const Controller = lazy(() => import("@/pages/Controller"));
const Harvest = lazy(() => import("@/pages/Harvest"));
const Panel = lazy(() => import("@/pages/Panel"));
const Foundry = lazy(() => import("@/pages/Foundry"));
const GameHud = lazy(() => import("@/pages/game/GameHud"));
const CharacterWindow = lazy(() => import("@/pages/game/CharacterWindow"));
const SpellBook = lazy(() => import("@/pages/game/SpellBook"));
const InventoryQuest = lazy(() => import("@/pages/game/InventoryQuest"));
const WorldPage = lazy(prefetchWorldPage);

const queryClient = new QueryClient();

function RouteFallback() {
  return (
    <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">
      Loading…
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Switch>
        <Route path="/world" component={WorldPage} />
        <Route path="/cloudfix" component={WorldPage} />
        <Route path="/tutorial" component={WorldPage} />
        <Route path="/warlords" component={WorldPage} />
        <Route path="/classes" component={Classes} />
        <Route path="/panel" component={Panel} />
        <Route path="/foundry" component={Foundry} />
        <Route path="/hud" component={GameHud} />
        <Route path="/character" component={CharacterWindow} />
        <Route path="/spellbook" component={SpellBook} />
        <Route path="/inventory" component={InventoryQuest} />
        <Route path="*">
          <AppLayout>
            <Switch>
              <Route path="/" component={Overview} />
              <Route path="/weapons" component={Weapons} />
              <Route path="/animations" component={Animations} />
              <Route path="/controller" component={Controller} />
              <Route path="/harvest" component={Harvest} />
              <Route component={NotFound} />
            </Switch>
          </AppLayout>
        </Route>
      </Switch>
    </Suspense>
  );
}

function App() {
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      await useAuthStore.getState().init();
      const { characterId } = await bootstrapFleetAuth();
      if (cancelled) return;
      await useCharacterTruthStore.getState().init(characterId);
      const gear = usePanelStore.getState().gear;
      if (gear.bag.length === 0 && Object.values(gear.equipped).every((v) => !v)) {
        const starter = await ensureHeroStarterGear(gear);
        usePanelStore.getState().setGear(starter);
      }
    })();

    const onAuthReady = () => {
      void useCharacterTruthStore.getState().reload();
    };
    window.addEventListener("grudge:auth:ready", onAuthReady);

    return () => {
      cancelled = true;
      window.removeEventListener("grudge:auth:ready", onAuthReady);
    };
  }, []);

  return (
    <div className="dark">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <FoundryProvider>
              <GlobalGbuxWallet />
              <Router />
            </FoundryProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </div>
  );
}

export default App;
