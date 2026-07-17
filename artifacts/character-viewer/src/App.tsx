import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { SelectorPage } from "@/pages/SelectorPage";
import { RosterPage } from "@/pages/RosterPage";
import { ViewerPage } from "@/pages/ViewerPage";
import { EntryPage } from "@/pages/EntryPage";
import { AdminPage } from "@/pages/AdminPage";
import { RetargetLabPage } from "@/pages/RetargetLabPage";
import NotFound from "@/pages/not-found";
import { ensureTutorialReturnTo } from "@/lib/returnTo";

/**
 * Legacy bookmarks — NEVER dump fleet entry into /viewer (blocks game entry).
 * Foundry = race/class pick; viewer is optional lab only.
 */
const LEGACY_ALIASES: Record<string, string> = {
  "/selector": "/foundry",
  "/character": "/foundry",
  "/studio": "/foundry",
  "/lab": "/viewer",
};

function LegacyRedirect({ to }: { to: string }) {
  const [, navigate] = useLocation();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}

/** Warlords create handoff: ?mode=create&returnTo=… → foundry (unarmed tutorial path). */
function EntryGate() {
  const [, navigate] = useLocation();
  useEffect(() => {
    ensureTutorialReturnTo();
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode");
    const era = params.get("era");
    // Fleet create / warlords entry → foundry, not viewer
    if (mode === "create" || era === "warlords" || params.get("returnTo")) {
      navigate("/foundry", { replace: true });
    }
  }, [navigate]);
  return <EntryPage />;
}

function Router() {
  return (
    <Switch>
      {Object.entries(LEGACY_ALIASES).map(([from, to]) => (
        <Route key={from} path={from}>
          <LegacyRedirect to={to} />
        </Route>
      ))}
      {/* Canonical entry — never open /viewer as default */}
      <Route path="/" component={EntryGate} />
      <Route path="/foundry" component={SelectorPage} />
      <Route path="/roster" component={RosterPage} />
      {/* Optional gear/animation lab — not the game entry funnel */}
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
