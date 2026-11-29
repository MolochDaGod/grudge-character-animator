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
import { normalizeLandingLocation } from "@/lib/foundryLanding";
import { ErrorBoundary } from "@/components/ErrorBoundary";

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
 * Warlords create handoff: ?mode=create&returnTo=… → foundry once.
 * Do NOT trap on era=warlords alone (every fleet handoff includes it → infinite loop).
 */
function EntryGate() {
  const [, navigate] = useLocation();
  useEffect(() => {
    // Strip cabin theater deep-links from hub home (captain_quarters is not product home)
    const normalized = normalizeLandingLocation();
    if (normalized) {
      window.history.replaceState({}, "", normalized);
    }
    persistReturnToFromUrl();
    ensureTutorialReturnTo();
    const params = new URLSearchParams(window.location.search);
    // Open pure Warlords scene (embed / automation / Forge preview)
    const flags = parseSceneOpenFlags(window.location.search);
    if (flags.sceneMode || params.get("scene") === "1") {
      navigate("/scene/warlords" + window.location.search, { replace: true });
      return;
    }
    const mode = params.get("mode");
    // Create only when explicitly requested — never trap on era=warlords alone
    // returnTo alone used to force /foundry and skip the account library; keep hub.
    const wantsCreate = mode === "create";
    if (wantsCreate) {
      stripGateQueryFromUrl();
      const era = (params.get("era") || "warlords").toLowerCase();
      const slot = params.get("slot");
      // Warlords create = Foundry grudge6. Other eras stay on their hub scene.
      if (era === "warlords" || era === "gcs" || era === "grudge6") {
        const q = new URLSearchParams({ era: "warlords" });
        if (slot != null) q.set("slot", slot);
        navigate(`/foundry?${q.toString()}`, { replace: true });
        return;
      }
      const q = new URLSearchParams({ era });
      if (slot != null) q.set("slot", slot);
      navigate(`/?${q.toString()}`, { replace: true });
      return;
    }
    // Clean residual gate params if user is just viewing the hub.
    stripGateQueryFromUrl();
  }, [navigate]);
  return <EntryPage />;
}

/** /foundry?scene=1 → pure scene; otherwise create SelectorPage */
function FoundryGate() {
  const [, navigate] = useLocation();
  useEffect(() => {
    // Rewrite captain_quarters&cabin=1 → clean /foundry?era&slot (no theater junk)
    const next = normalizeLandingLocation();
    if (next) window.history.replaceState({}, "", next);
    const era = (new URLSearchParams(window.location.search).get("era") || "").toLowerCase();
    if (era === "voxel" || era === "vox" || era === "grudox" || era === "explorer") {
      navigate("/?era=voxel", { replace: true });
    }
  }, [navigate]);
  const flags = parseSceneOpenFlags();
  if (flags.sceneMode) return <WarlordsScenePage />;
  const era = (new URLSearchParams(window.location.search).get("era") || "").toLowerCase();
  if (era === "voxel" || era === "vox" || era === "grudox" || era === "explorer") {
    return null;
  }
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
    <ErrorBoundary>
      <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
        <Router />
      </WouterRouter>
    </ErrorBoundary>
  );
}

export default App;
