/**
 * My Heroes — 4 era scenes × 4 character slots each.
 *
 * Warlords empty "+":
 *   WCS character creation → GrudgeBuilder POST (account + UUID)
 *   → AI avatar → cNFT mint → return here with characterId attach.
 * Other eras: era create / play URL.
 * Selected hero → play destinations / activate on Engine Account DB.
 */
import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import {
  Home,
  LogIn,
  Map,
  Ship,
  Swords,
} from "lucide-react";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import { FleetNavBar } from "../components/FleetNavBar";
import { FoundryLandingBackground } from "../components/FoundryLandingBackground";
import { EraFourSlotScene } from "../components/EraFourSlotScene";
import {
  readStoredEra,
  persistEra,
  normalizeGameEra,
  ERA_META,
  GAME_ERAS,
  ERA_SLOT_COUNT,
  type GameEra,
} from "../lib/gameEras";
import { isAuthenticated, buildLoginUrl, getDisplayName } from "../lib/fleetAuth";
import { activateCharacter, type SavedCharacter } from "../lib/grudgeAPI";
import {
  loadEngineSession,
  activeCharacterIdFromAccount,
  probeEngineAccountDb,
  type EngineAccount,
  type EngineSession,
} from "../lib/engineAccount";
import { pipelineForEra } from "../lib/eraCharacterContract";
import { enterWarlordsWithCharacter } from "../lib/launchToGame";
import type { WarlordsPlayDest } from "../lib/studioLinks";
import {
  launchWarlordsCreate,
  readCreateHandoffFromUrl,
} from "../lib/warlordsCreate";
import { setActiveCharacterLocal } from "../lib/studioLinks";

const PLAY_DESTS: {
  id: WarlordsPlayDest;
  label: string;
  hint: string;
  icon: ReactNode;
}[] = [
  { id: "home_island", label: "Home Island", hint: "Your private island camp", icon: <Home className="w-4 h-4" /> },
  { id: "zone", label: "Open Zone", hint: "Haven Shore live server", icon: <Map className="w-4 h-4" /> },
  { id: "lobby", label: "Lobby", hint: "Multiplayer lobby staging", icon: <Swords className="w-4 h-4" /> },
  { id: "tutorial", label: "Tutorial", hint: "Shipwreck unarmed start", icon: <Ship className="w-4 h-4" /> },
  { id: "world", label: "World Map", hint: "World runtime / map", icon: <Map className="w-4 h-4" /> },
];

export function EntryPage() {
  const [, navigate] = useLocation();
  const [era, setEra] = useState<GameEra>(() => readStoredEra());
  const [signedIn, setSignedIn] = useState(isAuthenticated());
  const [heroes, setHeroes] = useState<SavedCharacter[]>([]);
  const [account, setAccount] = useState<EngineAccount | null>(null);
  const [bagCount, setBagCount] = useState(0);
  const [engineOk, setEngineOk] = useState<boolean | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [dest, setDest] = useState<WarlordsPlayDest>("home_island");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const handoff = readCreateHandoffFromUrl(params.toString());

    // Post-WCS / post-Builder return: attach characterId to account era slot
    if (handoff.characterId) {
      persistEra("warlords");
      setEra("warlords");
      void (async () => {
        try {
          await activateCharacter(handoff.characterId!, "warlords").catch(() => {});
          setActiveCharacterLocal(handoff.characterId!);
          const session = await loadEngineSession("warlords");
          applySession(session, "warlords");
          const idx = session.characters.findIndex(
            (c) => c.id === handoff.characterId,
          );
          if (idx >= 0) setSelectedIndex(idx);
          else if (handoff.slot != null) setSelectedIndex(handoff.slot);
        } catch {
          /* roster reload still runs via era effect */
        }
        // Strip handoff params so refresh doesn't re-activate loops
        const clean = new URL(window.location.href);
        ["characterId", "character_id", "id", "from", "mode", "cnft"].forEach((k) =>
          clean.searchParams.delete(k),
        );
        clean.searchParams.set("era", "warlords");
        window.history.replaceState({}, "", clean.pathname + clean.search);
      })();
      return;
    }

    // Explicit create mode → Warlords WCS funnel (not Foundry mesh)
    if (params.get("mode") === "create") {
      const e = params.get("era")
        ? normalizeGameEra(params.get("era"))
        : readStoredEra();
      persistEra(e);
      if (ERA_META[e].createKind === "wcs") {
        const slotRaw = params.get("slot");
        const slot =
          slotRaw != null && !Number.isNaN(Number(slotRaw))
            ? Number(slotRaw)
            : undefined;
        launchWarlordsCreate({ slot });
        return;
      }
      if (ERA_META[e].foundryCreate && params.get("mesh") === "1") {
        navigate(`/foundry?era=${e}`, { replace: true });
        return;
      }
    }
    const d = params.get("dest") as WarlordsPlayDest | null;
    if (d && PLAY_DESTS.some((p) => p.id === d)) setDest(d);
  }, [navigate]);

  const applySession = (session: EngineSession, forEra: GameEra) => {
    setSignedIn(session.authenticated);
    setAccount(session.account);
    setBagCount(session.inventory.length);
    const list = (session.characters as SavedCharacter[]).slice(0, ERA_SLOT_COUNT);
    setHeroes(list);
    const activeId =
      activeCharacterIdFromAccount(session.account, forEra) || list[0]?.id || null;
    const idx = activeId ? list.findIndex((h) => h.id === activeId) : list[0] ? 0 : null;
    setSelectedIndex(idx !== null && idx >= 0 ? idx : list[0] ? 0 : null);
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const health = await probeEngineAccountDb();
      if (!cancelled) setEngineOk(health.ok);
      const session = await loadEngineSession(era);
      if (cancelled) return;
      applySession(session, era);
    })();
    const onAuth = () => {
      void loadEngineSession(era).then((s) => {
        if (!cancelled) applySession(s, era);
      });
    };
    window.addEventListener("grudge:auth:ready", onAuth);
    window.addEventListener("storage", onAuth);
    return () => {
      cancelled = true;
      window.removeEventListener("grudge:auth:ready", onAuth);
      window.removeEventListener("storage", onAuth);
    };
  }, [era]);

  const eraMeta = ERA_META[era];
  const pipeline = pipelineForEra(era);
  const slots: (SavedCharacter | null)[] = Array.from(
    { length: ERA_SLOT_COUNT },
    (_, i) => heroes[i] ?? null,
  );
  const selected =
    selectedIndex != null && selectedIndex >= 0 ? slots[selectedIndex] : null;
  const tokens = account?.characterTokens ?? null;

  const switchEra = (next: GameEra) => {
    persistEra(next);
    setEra(next);
    setError(null);
    setSelectedIndex(null);
  };

  const onCreateSlot = (index: number) => {
    setError(null);
    // Warlords: WCS → GrudgeBuilder create + AI avatar cNFT + account UUID
    if (eraMeta.createKind === "wcs" || era === "warlords") {
      if (!signedIn) {
        window.location.assign(buildLoginUrl(window.location.href));
        return;
      }
      launchWarlordsCreate({ slot: index });
      return;
    }
    // Optional mesh Foundry only via explicit mesh=1 (not empty-slot default)
    if (eraMeta.foundryCreate && new URLSearchParams(window.location.search).get("mesh") === "1") {
      navigate(`/foundry?era=${era}&slot=${index}`);
      return;
    }
    // Other eras: era play / create surface
    if (eraMeta.createUrl) {
      window.location.assign(eraMeta.createUrl);
      return;
    }
    window.location.assign(eraMeta.playUrl);
  };

  const enterPlay = async () => {
    setError(null);
    if (!selected?.id) {
      setError("Select a hero (or tap + to add one).");
      return;
    }
    setBusy(true);
    try {
      await activateCharacter(selected.id, era).catch(() => {});
      enterWarlordsWithCharacter(selected.id, dest, { sector: "haven_shore" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not enter play");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full text-slate-100 flex flex-col relative overflow-hidden">
      <FoundryLandingBackground variant="hub" dark={0.78} />

      <div className="relative z-10 flex flex-col min-h-screen">
        <StudioWorkspaceNav />
        <FleetNavBar subtitle="4 eras · 4 heroes each · Engine Account" />

        <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-5 flex flex-col gap-5 w-full">
          {/* Era scene switcher — 4 scenes */}
          <div className="flex flex-wrap justify-center gap-2">
            {GAME_ERAS.map((e) => {
              const m = ERA_META[e];
              const on = era === e;
              return (
                <button
                  key={e}
                  type="button"
                  onClick={() => switchEra(e)}
                  className={`px-3 py-2 rounded-lg border text-[11px] font-display uppercase tracking-wider transition ${
                    on
                      ? "border-amber-400/60 bg-amber-500/15 text-amber-50 shadow-[0_0_18px_rgba(246,201,69,0.2)]"
                      : "border-white/10 bg-black/40 text-slate-400 hover:text-amber-100"
                  }`}
                >
                  {m.shortLabel}
                  <span className="ml-1.5 font-mono opacity-70 normal-case">×{ERA_SLOT_COUNT}</span>
                  <span className="ml-1 opacity-50 normal-case text-[9px]">{m.pipeline}</span>
                </button>
              );
            })}
          </div>

          {/* Auth strip */}
          {!signedIn ? (
            <div className="forge-panel p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-sm text-slate-300">
                Sign in with Grudge ID to load your <strong className="font-normal text-amber-100">4 heroes per era</strong>{" "}
                from the Engine Account database.
              </p>
              <a
                href={buildLoginUrl(window.location.href)}
                className="forge-btn-create px-5 py-2 font-display text-sm uppercase tracking-wider inline-flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" /> Sign in
              </a>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-2 text-[11px] font-mono">
              <span className="px-2 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-200">
                {getDisplayName() || account?.grudgeId || "Player"}
              </span>
              <span className="px-2 py-1 rounded border border-amber-500/25 bg-black/40 text-amber-100/70">
                {eraMeta.shortLabel} · {pipeline}
              </span>
              {tokens != null && (
                <span className="px-2 py-1 rounded border border-sky-500/30 bg-sky-500/10 text-sky-200">
                  {tokens} tokens
                </span>
              )}
              <span className="px-2 py-1 rounded border border-violet-500/30 bg-violet-500/10 text-violet-200">
                bag {bagCount}
              </span>
              {engineOk != null && (
                <span
                  className={`px-2 py-1 rounded border ${
                    engineOk
                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-500/30 bg-rose-500/10 text-rose-200"
                  }`}
                >
                  Engine {engineOk ? "online" : "offline"}
                </span>
              )}
            </div>
          )}

          {/* Three.js 4-slot scene */}
          <EraFourSlotScene
            era={era}
            slots={slots}
            selectedIndex={selectedIndex}
            onSelectSlot={(i) => {
              setSelectedIndex(i);
              setError(null);
            }}
            onCreateSlot={onCreateSlot}
          />

          {selected && (
            <div className="forge-panel p-3 text-center">
              <div className="font-display text-lg tracking-[0.15em] text-amber-100">
                {selected.name?.toUpperCase()}
              </div>
              <div className="text-sm text-amber-100/60 mt-0.5 capitalize">
                {selected.raceId} · {selected.classId} · Lv {selected.level ?? 20} · {pipeline}
              </div>
            </div>
          )}

          {/* Game UI — destinations + enter play */}
          <section className="forge-panel p-4 sm:p-5 flex flex-col gap-3">
            <div className="text-[11px] uppercase tracking-[0.2em] text-amber-200/50 font-display text-center">
              Enter play · {eraMeta.shortLabel}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {PLAY_DESTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDest(d.id)}
                  title={d.hint}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-display uppercase tracking-wider border transition ${
                    dest === d.id
                      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-100"
                      : "border-amber-500/15 text-slate-400 hover:text-amber-100"
                  }`}
                >
                  {d.icon}
                  {d.label}
                </button>
              ))}
            </div>
            {error && <p className="text-sm text-red-400 text-center">{error}</p>}
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                disabled={busy || !selected}
                onClick={() => void enterPlay()}
                className="forge-btn-create px-6 py-2.5 font-display text-sm uppercase tracking-wider disabled:opacity-40"
              >
                {busy ? "Entering…" : "Enter live play"}
              </button>
              <button
                type="button"
                onClick={() => onCreateSlot(selectedIndex ?? heroes.length)}
                className="px-5 py-2.5 rounded-md border border-amber-500/30 bg-black/40 font-display text-sm uppercase tracking-wider text-amber-100/90 hover:bg-amber-500/10"
              >
                + Add hero
              </button>
            </div>
            <p className="text-center text-[10px] text-white/35">
              {heroes.filter(Boolean).length}/{ERA_SLOT_COUNT} slots · Engine Account roster
              {era === "warlords" && (
                <> · Warlords create: WCS → AI avatar cNFT → account UUID</>
              )}
            </p>
            {era === "warlords" && (
              <p className="text-center text-[10px] text-white/30">
                Optional mesh kit:{" "}
                <button
                  type="button"
                  className="underline hover:text-amber-200/70"
                  onClick={() => navigate("/foundry?era=warlords&mesh=1")}
                >
                  Foundry grudge6
                </button>
              </p>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
