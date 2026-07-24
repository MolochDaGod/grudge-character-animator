/**
 * My Heroes — 4-slot Warlords select scene (Undead forge aesthetic).
 * Empty slots → Foundry create. Selected hero → enter live play destinations.
 */
import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import {
  Hammer,
  Home,
  LogIn,
  Map,
  Plus,
  Ship,
  Swords,
  Users,
} from "lucide-react";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import { FleetNavBar } from "../components/FleetNavBar";
import { FoundryLandingBackground } from "../components/FoundryLandingBackground";
import {
  readStoredEra,
  ERA_META,
  eraAllowsCharacters,
  type GameEra,
} from "../lib/gameEras";
import { isAuthenticated, buildLoginUrl, getDisplayName } from "../lib/fleetAuth";
import { activateCharacter, type SavedCharacter } from "../lib/grudgeAPI";
import {
  loadEngineSession,
  activeCharacterIdFromAccount,
  maxSlotsForEra,
  probeEngineAccountDb,
  type EngineAccount,
  type EngineSession,
} from "../lib/engineAccount";
import {
  GRUDGEWAR_REFERENCE,
  productSlotCap,
  pipelineForEra,
} from "../lib/eraCharacterContract";
import { enterWarlordsWithCharacter } from "../lib/launchToGame";
import type { WarlordsPlayDest } from "../lib/studioLinks";
import { uiAssetUrl } from "../config/assets";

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

function raceEmblem(raceId?: string): string {
  const id = (raceId || "human").toLowerCase().replace(/[^a-z]/g, "");
  const map: Record<string, string> = {
    human: "human",
    elf: "elf",
    highelves: "elf",
    dwarf: "dwarf",
    dwarves: "dwarf",
    orc: "orc",
    orcs: "orc",
    barbarian: "barbarian",
    barbarians: "barbarian",
    undead: "undead",
    westernkingdoms: "human",
  };
  return uiAssetUrl(`/assets/emblems/${map[id] || "human"}.webp`);
}

export function EntryPage() {
  const [, navigate] = useLocation();
  const era = readStoredEra() as GameEra;
  const [signedIn, setSignedIn] = useState(isAuthenticated());
  const [heroes, setHeroes] = useState<SavedCharacter[]>([]);
  const [account, setAccount] = useState<EngineAccount | null>(null);
  const [bagCount, setBagCount] = useState(0);
  const [engineOk, setEngineOk] = useState<boolean | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dest, setDest] = useState<WarlordsPlayDest>("home_island");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "create") {
      navigate("/foundry", { replace: true });
      return;
    }
    const d = params.get("dest") as WarlordsPlayDest | null;
    if (d && PLAY_DESTS.some((p) => p.id === d)) {
      setDest(d);
    }
  }, [navigate]);

  const applySession = (session: EngineSession) => {
    setSignedIn(session.authenticated);
    setAccount(session.account);
    setBagCount(session.inventory.length);
    const list = (session.characters as SavedCharacter[]).slice(0, MAX_SLOTS);
    setHeroes(list);
    const active =
      activeCharacterIdFromAccount(session.account, era) ||
      list[0]?.id ||
      null;
    setSelectedId((prev) => {
      if (prev && list.some((h) => h.id === prev)) return prev;
      return active;
    });
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const health = await probeEngineAccountDb();
      if (!cancelled) setEngineOk(health.ok);
      const session = await loadEngineSession(era);
      if (cancelled) return;
      applySession(session);
    })();
    const onAuth = () => {
      void loadEngineSession(era).then((s) => {
        if (!cancelled) applySession(s);
      });
    };
    window.addEventListener("grudge:auth:ready", onAuth);
    window.addEventListener("storage", onAuth);
    return () => {
      cancelled = true;
      window.removeEventListener("grudge:auth:ready", onAuth);
      window.removeEventListener("storage", onAuth);
    };
  }, [era]); // eslint-disable-line react-hooks/exhaustive-deps

  const eraMeta = ERA_META[era];
  const charactersOn = eraAllowsCharacters(era);
  const slotCap = charactersOn
    ? productSlotCap(era, maxSlotsForEra(account, era))
    : 0;
  const slots: (SavedCharacter | null)[] = Array.from(
    { length: Math.max(slotCap, 0) },
    (_, i) => heroes[i] ?? null,
  );
  const selected = heroes.find((h) => h.id === selectedId) ?? null;
  const tokens = account?.characterTokens ?? null;
  const pipeline = pipelineForEra(era);

  const enterPlay = async () => {
    setError(null);
    if (!selectedId) {
      setError("Select a hero slot (or forge a new one).");
      return;
    }
    setBusy(true);
    try {
      await activateCharacter(selectedId, era).catch(() => {});
      enterWarlordsWithCharacter(selectedId, dest, { sector: "haven_shore" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not enter play");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full text-slate-100 flex flex-col relative overflow-hidden">
      <FoundryLandingBackground variant="hub" dark={0.75} />

      <div className="relative z-10 flex flex-col min-h-screen">
        <StudioWorkspaceNav />
        <FleetNavBar subtitle="Engine Account · Shared roster · Enter live play" />

        <main className="flex-1 max-w-5xl mx-auto px-4 py-8 flex flex-col gap-8 w-full">
          <section className="text-center">
            <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-[0.2em] text-amber-100 drop-shadow-[0_0_18px_rgba(246,201,69,0.35)]">
              SELECT YOUR HERO
            </h1>
            <p className="mt-2 text-sm text-amber-100/60 max-w-lg mx-auto leading-relaxed">
              <strong className="text-amber-200/80 font-normal">{eraMeta.shortLabel}</strong>
              {" · "}
              pipeline <code className="text-amber-100/80">{pipeline}</code>
              {" · "}
              {charactersOn ? (
                <>
                  <strong className="text-amber-200/80 font-normal">{slotCap} hero slots</strong>
                  {" on the shared Engine Account DB. "}
                  {era === "warlords" && (
                    <>
                      grudge6 create via Foundry — camp ref{" "}
                      <a
                        href={GRUDGEWAR_REFERENCE.puterApp}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sky-300/90 underline-offset-2 hover:underline"
                      >
                        grudgewar
                      </a>
                      .
                    </>
                  )}
                  {era === "nexus" && <>Toon RTS 12 characters (select/link — not grudge6 mesh forge).</>}
                  {era === "voxel" && <>Voxel / Explorer heroes (TVS pipeline).</>}
                </>
              ) : (
                <span className="text-rose-200/90">
                  No character roster in production (Armada = ships only).
                </span>
              )}
            </p>
            {signedIn ? (
              <div className="mt-3 flex flex-wrap justify-center gap-2 text-[11px] font-mono">
                <span className="px-2 py-1 rounded border border-emerald-500/30 bg-emerald-500/10 text-emerald-200">
                  {getDisplayName() || account?.grudgeId || "Player"}
                </span>
                {account?.grudgeId && (
                  <span className="px-2 py-1 rounded border border-amber-500/25 bg-black/40 text-amber-100/70">
                    {account.grudgeId}
                  </span>
                )}
                {account?.id && (
                  <span className="px-2 py-1 rounded border border-slate-500/30 bg-black/40 text-slate-400" title="Engine accounts.id">
                    acct {account.id.slice(0, 8)}…
                  </span>
                )}
                {tokens != null && (
                  <span className="px-2 py-1 rounded border border-sky-500/30 bg-sky-500/10 text-sky-200">
                    {tokens} create token{tokens === 1 ? "" : "s"}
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
                    Engine DB {engineOk ? "online" : "offline"}
                  </span>
                )}
              </div>
            ) : null}
          </section>

          {!signedIn && (
            <div className="forge-panel p-5 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-sm text-slate-300">
                Sign in with Grudge ID to load your <strong className="font-normal text-amber-100">shared Engine account</strong> —
                characters and inventory sync across character.grudge-studio.com, client.grudge-studio.com, and grudgewarlords.com.
              </p>
              <a
                href={buildLoginUrl(window.location.href)}
                className="forge-btn-create px-5 py-2 font-display text-sm uppercase tracking-wider inline-flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" /> Sign in with Grudge ID
              </a>
            </div>
          )}

          {!charactersOn && (
            <div className="forge-panel p-6 text-center text-sm text-slate-300">
              <p className="font-display text-amber-100/90 tracking-wider uppercase text-xs mb-2">
                {eraMeta.shortLabel} · no heroes
              </p>
              <p>
                Production has no character roster for this era. Switch to{" "}
                <strong className="text-amber-100 font-normal">Warlords</strong> (grudge6×4),{" "}
                <strong className="text-amber-100 font-normal">Nexus</strong> (toon×12), or{" "}
                <strong className="text-amber-100 font-normal">Voxel</strong> (×4).
              </p>
            </div>
          )}

          {/* Era pedestals — count from product law (4 / 12 / 4 / 0) */}
          {charactersOn && (
          <section
            className={`grid gap-4 ${
              slotCap > 4 ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "grid-cols-2 lg:grid-cols-4"
            }`}
          >
            {slots.map((hero, i) => {
              if (!hero) {
                return (
                  <button
                    key={`empty-${i}`}
                    type="button"
                    onClick={() => {
                      // Only Warlords uses Foundry grudge6 mesh create
                      if (eraMeta.foundryCreate) navigate("/foundry");
                      else setError(
                        era === "nexus"
                          ? "Nexus uses the Toon 12 roster — link/select a toon hero (not grudge6 Foundry)."
                          : "Voxel heroes are created on the Voxel/Explorer path — not Foundry grudge6.",
                      );
                    }}
                    className="forge-panel min-h-[200px] p-4 flex flex-col items-center justify-center gap-3 border border-dashed border-amber-600/30 hover:border-amber-400/50 hover:bg-amber-500/5 transition group"
                  >
                    <div className="w-20 h-20 rounded-full border-2 border-dashed border-amber-600/40 flex items-center justify-center group-hover:border-amber-400/60 group-hover:shadow-[0_0_20px_rgba(251,191,36,0.25)] transition">
                      <Plus className="w-8 h-8 text-amber-400/60 group-hover:text-amber-300" />
                    </div>
                    <span className="font-display text-[11px] uppercase tracking-[0.2em] text-slate-400">
                      Slot {i + 1} · {eraMeta.foundryCreate ? "Forge" : pipeline}
                    </span>
                  </button>
                );
              }
              const isSel = hero.id === selectedId;
              return (
                <button
                  key={hero.id}
                  type="button"
                  onClick={() => setSelectedId(hero.id)}
                  className={`forge-panel min-h-[200px] p-4 flex flex-col items-center gap-3 text-center transition ${
                    isSel
                      ? "ring-2 ring-amber-400/70 shadow-[0_0_28px_rgba(251,191,36,0.25)] bg-amber-500/10"
                      : "hover:brightness-110"
                  }`}
                >
                  <div
                    className={`relative w-24 h-24 rounded-full overflow-hidden bg-black/60 ${
                      isSel ? "ring-2 ring-amber-400" : "ring-1 ring-amber-700/40"
                    }`}
                  >
                    <img
                      src={raceEmblem(hero.raceId)}
                      alt={hero.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.opacity = "0.3";
                      }}
                    />
                    <span className="absolute bottom-0 inset-x-0 bg-black/75 text-[9px] font-mono text-amber-300 py-0.5">
                      Lv {hero.level ?? 20}
                    </span>
                  </div>
                  <div className="w-full min-w-0">
                    <div className="font-display font-bold text-amber-50 text-sm truncate">
                      {hero.name || "Hero"}
                    </div>
                    <div className="text-[11px] text-slate-400 capitalize truncate">
                      {hero.raceId} · {hero.classId}
                    </div>
                    {isSel && (
                      <span className="inline-block mt-1 text-[9px] font-display uppercase tracking-wider text-emerald-300">
                        Selected
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </section>
          )}

          {/* Selected lore strip */}
          {selected && charactersOn && (
            <div className="forge-panel p-4 text-center">
              <div className="font-display text-xl tracking-[0.15em] text-red-300">
                {selected.name?.toUpperCase()}
              </div>
              <div className="text-sm text-amber-100/70 mt-1 capitalize">
                {selected.raceId} · {selected.classId} · Level {selected.level ?? 20}
              </div>
            </div>
          )}

          {/* Enter play */}
          <section className="forge-panel p-5 flex flex-col gap-4">
            <div className="text-[11px] uppercase tracking-[0.2em] text-amber-200/50 font-display text-center">
              Enter live play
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
                disabled={busy || !selectedId}
                onClick={() => void enterPlay()}
                className="forge-btn-create flex items-center gap-2 px-6 py-2.5 font-display font-bold text-sm tracking-wider uppercase disabled:opacity-40"
              >
                <Swords className="w-4 h-4" />
                {busy ? "Entering…" : "Enter with hero"}
              </button>
              <button
                type="button"
                onClick={() => navigate("/foundry")}
                className="forge-btn-cancel flex items-center gap-2 px-5 py-2.5 font-display text-sm tracking-wider uppercase"
              >
                <Hammer className="w-4 h-4" /> Forge new
              </button>
            </div>
          </section>

          <p className="text-center text-[11px] text-slate-500 flex items-center justify-center gap-1.5">
            <Users className="w-3.5 h-3.5" />
            {heroes.length}/{MAX_SLOTS} slots filled
          </p>
        </main>
      </div>
    </div>
  );
}
