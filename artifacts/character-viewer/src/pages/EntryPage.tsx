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
import { readStoredEra, type GameEra } from "../lib/gameEras";
import { isAuthenticated, buildLoginUrl } from "../lib/fleetAuth";
import {
  getCharactersEnvelope,
  activateCharacter,
  type SavedCharacter,
} from "../lib/grudgeAPI";
import { enterWarlordsWithCharacter } from "../lib/launchToGame";
import type { WarlordsPlayDest } from "../lib/studioLinks";

const MAX_SLOTS = 4;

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
  const era = readStoredEra() as GameEra;
  const [signedIn, setSignedIn] = useState(isAuthenticated());
  const [heroes, setHeroes] = useState<SavedCharacter[]>([]);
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
    // Top-nav play chips: /?dest=home_island|zone|lobby|tutorial|world
    const d = params.get("dest") as WarlordsPlayDest | null;
    if (d && PLAY_DESTS.some((p) => p.id === d)) {
      setDest(d);
    }
  }, [navigate]);

  useEffect(() => {
    if (!isAuthenticated()) {
      setSignedIn(false);
      return;
    }
    setSignedIn(true);
    getCharactersEnvelope(era)
      .then((env) => {
        const list = (env.characters ?? []).slice(0, MAX_SLOTS);
        setHeroes(list);
        if (list[0] && !selectedId) setSelectedId(list[0].id);
      })
      .catch(() => setHeroes([]));
  }, [era]); // eslint-disable-line react-hooks/exhaustive-deps

  const slots: (SavedCharacter | null)[] = Array.from({ length: MAX_SLOTS }, (_, i) => heroes[i] ?? null);

  const enterPlay = async () => {
    setError(null);
    if (!selectedId) {
      setError("Select a hero slot (or create one in the Foundry).");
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
    <div
      className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 50% -10%, hsl(38 60% 22% / 0.3), transparent 55%)",
      }}
    >
      <StudioWorkspaceNav />
      <FleetNavBar subtitle="Warlords Foundry · Create heroes · Enter live play" />

      <main className="max-w-4xl mx-auto px-5 py-8 flex flex-col gap-8 w-full">
        <section className="text-center flex flex-col gap-2">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-amber-50 tracking-wide">
            Your Warlords heroes
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed max-w-xl mx-auto">
            Foundry is only for <span className="text-amber-200">making characters</span>. Pick one of your{" "}
            <span className="text-amber-200">4 slots</span>, then enter live play — home island, open zone,
            lobby, tutorial, or world.
          </p>
        </section>

        {/* 4-character scene */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {slots.map((hero, i) => {
            const selected = hero && hero.id === selectedId;
            if (!hero) {
              return (
                <button
                  key={`empty-${i}`}
                  type="button"
                  onClick={() => navigate("/foundry")}
                  className="rpg-frame min-h-[140px] p-4 flex flex-col items-center justify-center gap-2 border border-dashed border-amber-500/25 hover:border-amber-400/50 hover:bg-amber-500/5 transition"
                >
                  <Plus className="w-7 h-7 text-amber-400/70" />
                  <span className="font-display text-[11px] uppercase tracking-wider text-slate-400">
                    Slot {i + 1} · Create
                  </span>
                </button>
              );
            }
            return (
              <button
                key={hero.id}
                type="button"
                onClick={() => setSelectedId(hero.id)}
                className={`rpg-frame min-h-[140px] p-4 flex flex-col items-start gap-2 text-left transition ${
                  selected
                    ? "ring-2 ring-amber-400/60 bg-amber-500/10"
                    : "hover:brightness-110"
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[10px] uppercase tracking-wider text-amber-200/50">Slot {i + 1}</span>
                  {selected && (
                    <span className="text-[9px] font-display uppercase text-emerald-300">Selected</span>
                  )}
                </div>
                <div className="font-display font-bold text-amber-50 text-sm truncate w-full">
                  {hero.name || "Hero"}
                </div>
                <div className="text-[11px] text-slate-400 capitalize">
                  {hero.raceId} · {hero.classId}
                </div>
                <div className="mt-auto font-mono text-[9px] text-slate-600 truncate w-full">{hero.id}</div>
              </button>
            );
          })}
        </section>

        {/* Play destination picker */}
        <section className="rpg-frame p-5 flex flex-col gap-4">
          <div className="text-[11px] uppercase tracking-wider text-amber-200/50 font-display">
            Enter live play with selected hero
          </div>
          <div className="flex flex-wrap gap-2">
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
          {error && <p className="text-sm text-red-400">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy || !selectedId}
              onClick={() => void enterPlay()}
              className="rpg-btn-tex flex items-center gap-2 px-5 py-2 font-display font-bold text-sm disabled:opacity-40"
            >
              <Swords className="w-4 h-4" />
              {busy ? "Entering…" : "Enter with selected hero"}
            </button>
            <button
              type="button"
              onClick={() => navigate("/foundry")}
              className="flex items-center gap-2 px-4 py-2 rounded-md border border-amber-500/30 text-amber-100 font-display text-sm hover:bg-amber-500/10"
            >
              <Hammer className="w-4 h-4" /> New hero in Foundry
            </button>
            {!signedIn && (
              <button
                type="button"
                onClick={() => window.location.assign(buildLoginUrl())}
                className="flex items-center gap-2 px-4 py-2 rounded-md border border-sky-500/30 text-sky-200 font-display text-sm"
              >
                <LogIn className="w-4 h-4" /> Sign in
              </button>
            )}
          </div>
        </section>

        <p className="text-center text-[11px] text-slate-500">
          Lab tools (3D viewer, retarget, pipeline) stay at <code className="text-slate-400">?studio=1</code> — not
          part of the play funnel.
        </p>
      </main>
    </div>
  );
}
