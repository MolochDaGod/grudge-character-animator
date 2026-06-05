import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useAuthStore } from "@/state/authStore";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout/AppLayout";
import Overview from "@/pages/Overview";
import Classes from "@/pages/Classes";
import Weapons from "@/pages/Weapons";
import Animations from "@/pages/Animations";
import Controller from "@/pages/Controller";
import Harvest from "@/pages/Harvest";
import Panel from "@/pages/Panel";
import Foundry from "@/pages/Foundry";
import GameHud from "@/pages/game/GameHud";
import CharacterWindow from "@/pages/game/CharacterWindow";
import SpellBook from "@/pages/game/SpellBook";
import InventoryQuest from "@/pages/game/InventoryQuest";
import WorldPage from "@/pages/world/WorldPage";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient();

function Router() {
  return (
    <Switch>
      <Route path="/world" component={WorldPage} />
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
            <Route path="/classes" component={Classes} />
            <Route path="/weapons" component={Weapons} />
            <Route path="/animations" component={Animations} />
            <Route path="/controller" component={Controller} />
            <Route path="/harvest" component={Harvest} />
            <Route component={NotFound} />
          </Switch>
        </AppLayout>
      </Route>
    </Switch>
  );
}

function App() {
  useEffect(() => {
    void useAuthStore.getState().init();
  }, []);

  return (
    <div className="dark">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </div>
  );
}

export default App;
