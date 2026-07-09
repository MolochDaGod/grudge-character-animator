import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { SelectorPage } from "@/pages/SelectorPage";
import { RosterPage } from "@/pages/RosterPage";
import { ViewerPage } from "@/pages/ViewerPage";
import { AdminPage } from "@/pages/AdminPage";
import { RetargetLabPage } from "@/pages/RetargetLabPage";
import NotFound from "@/pages/not-found";

/** Legacy bookmarks and fleet links that predate the Foundry rename. */
const LEGACY_ALIASES: Record<string, string> = {
  "/selector": "/",
  "/foundry": "/",
  "/character": "/viewer",
  "/studio": "/viewer",
  "/lab": "/viewer",
};

function LegacyRedirect({ to }: { to: string }) {
  const [, navigate] = useLocation();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}

function Router() {
  return (
    <Switch>
      {Object.entries(LEGACY_ALIASES).map(([from, to]) => (
        <Route key={from} path={from}>
          <LegacyRedirect to={to} />
        </Route>
      ))}
      <Route path="/" component={SelectorPage} />
      <Route path="/foundry" component={SelectorPage} />
      <Route path="/roster" component={RosterPage} />
      <Route path="/viewer" component={ViewerPage} />
      <Route path="/admin" component={AdminPage} />
      <Route path="/retarget-lab" component={RetargetLabPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
      <Router />
    </WouterRouter>
  );
}

export default App;
