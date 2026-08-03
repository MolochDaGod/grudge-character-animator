import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { SelectorPage } from "@/pages/SelectorPage";
import { RosterPage } from "@/pages/RosterPage";
import { ViewerPage } from "@/pages/ViewerPage";
import { EntryPage } from "@/pages/EntryPage";
import { AdminPage } from "@/pages/AdminPage";
import { RetargetLabPage } from "@/pages/RetargetLabPage";
import { WarlordsScenePage } from "@/pages/WarlordsScenePage";
import { PrefabLabPage } from "@/pages/PrefabLabPage";
import NotFound from "@/pages/not-found";
import { ensureTutorialReturnTo, persistReturnToFromUrl } from "@/lib/returnTo";
import { parseSceneOpenFlags } from "@/lib/eraScenePattern";
import { LEGACY_PATH_ALIASES } from "@/lib/siteRoutes";

/**
 * Legacy bookmarks — NEVER dump fleet entry into /viewer (blocks game entry).
 * Foundry = race/class pick; viewer is optional lab only.
 * Slugs SSOT: lib/siteRoutes.ts
 */
const LEGACY_ALIASES: Record<string, string> = { ...LEGACY_PATH_ALIASES };

/** Query keys that force create-foundry; strip after first handoff so Hub/Foundry don't loop. */
const GATE_QUERY_KEYS = ["mode", "returnTo", "entry"] as const;

function stripGateQueryFromUrl(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  let changed = false;
  for (const key of GATE_QUERY_KEYS) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  // Keep era for roster context, but never let mode/returnTo re-trigger the gate.
  if (changed) {
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }
}

function LegacyRedirect({ to }: { to: string }) {
  const [, navigate] = useLocation();
  useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return null;
}

/**
 * Hub gate SSOT (anti-loop):
 * - ?era=warlords alone → My Heroes hub (never auto-foundry)
 * - ?mode=create only → /foundry once (returnTo stashed in session first)
 * - returnTo without mode=create → stash for post-pick play; stay on hub
 * Do NOT treat returnTo as create — Warlords always sends returnTo on handoffs.
 */
function EntryGate() {
  const [, navigate] = useLocation();
  useEffect(() => {
    // Stash returnTo / return_uri before any strip
    persistReturnToFromUrl();
    ensureTutorialReturnTo();
    const params = new URLSearchParams(window.location.search);
    // Open pure Warlords scene (embed / automation / Forge preview)
    const flags = parseSceneOpenFlags(window.location.search);
    if (flags.sceneMode || params.get("scene") === "1") {
      navigate("/scene/warlords" + window.location.search, { replace: true });
      return;
    }
    // ONLY explicit create mode opens Foundry — never returnTo alone, never era alone
    if (params.get("mode") === "create") {
      const era = params.get("era") || "warlords";
      const slot = params.get("slot");
      stripGateQueryFromUrl();
      const q = new URLSearchParams({ era });
      if (slot) q.set("slot", slot);
      navigate(`/foundry?${q.toString()}`, { replace: true });
      return;
    }
    // Hub visit: drop residual mode/entry only; keep era + dest for roster UX
    if (params.has("mode") || params.has("entry")) {
      stripGateQueryFromUrl();
    }
  }, [navigate]);
  return <EntryPage />;
}

/** /foundry?scene=1 → pure scene; otherwise create SelectorPage */
function FoundryGate() {
  const flags = parseSceneOpenFlags();
  if (flags.sceneMode) return <WarlordsScenePage />;
  return <SelectorPage />;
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
      {/* Warlords era scene — openable standalone (pattern template) */}
      <Route path="/scene/warlords" component={WarlordsScenePage} />
      <Route path="/scene" component={WarlordsScenePage} />
      <Route path="/foundry" component={FoundryGate} />
      <Route path="/roster" component={RosterPage} />
      {/* Prefab Lab — local race kits + Unity equipment + 24 class kits */}
      <Route path="/prefab" component={PrefabLabPage} />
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
