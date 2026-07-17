import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "wouter";
import { Hammer, Users, Swords, LogIn, Shield, Ship, Sparkles } from "lucide-react";
import { FleetNavBar } from "../components/FleetNavBar";
import {
  ERA_META,
  readStoredEra,
  persistEra,
  type GameEra,
} from "../lib/gameEras";
import { isAuthenticated, buildLoginUrl } from "../lib/fleetAuth";
import { getCharactersEnvelope } from "../lib/grudgeAPI";
import { playUrlForReturn } from "../lib/returnTo";

export function EntryPage() {
  const [, navigate] = useLocation();
  const [era] = useState<GameEra>(() => {
    const e = readStoredEra();
    persistEra(e);
    return e;
  });
  const [signedIn, setSignedIn] = useState(isAuthenticated());
  const [rosterCount, setRosterCount] = useState<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode");
    // Warlords create / returnTo → Foundry (unarmed tutorial), never /viewer
    if (mode === "create" || params.get("era") === "warlords" || params.get("returnTo")) {
      navigate("/foundry", { replace: true });
    }
  }, [navigate]);

  useEffect(() => {
    if (!isAuthenticated()) return;
    setSignedIn(true);
    getCharactersEnvelope(era)
      .then((env) => setRosterCount(env.characters?.length ?? 0))
      .catch(() => setRosterCount(null));
  }, [era]);

  const meta = ERA_META[era];
  const playUrl = playUrlForReturn();

  return (
    <div
      className="min-h-screen w-full bg-slate-950 text-slate-100"
      style={{
        backgroundImage:
          "radial-gradient(ellipse at 50% -10%, hsl(38 60% 22% / 0.3), transparent 55%)",
      }}
    >
      <FleetNavBar subtitle="Character Studio · Canonical Entry" />

      <main className="max-w-3xl mx-auto px-5 py-10 flex flex-col gap-8">
        <section className="text-center flex flex-col gap-3">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-amber-50 tracking-wide">
            Create your {meta.shortLabel} hero
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed max-w-xl mx-auto">
            {meta.description}. Build race, class, skills, and gear in the Foundry, test in the 3D
            viewer, then save to your account and play on islands (RTS-Grudge), world map & open
            water (Tactical Infinity), and auto-harvest (WCS) — all through Grudge Warlords.
          </p>
          {signedIn && rosterCount !== null && (
            <p className="text-[11px] text-amber-200/60 font-mono">
              {rosterCount} character{rosterCount === 1 ? "" : "s"} in your {meta.shortLabel} roster
            </p>
          )}
        </section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <ActionCard
            icon={<Hammer className="w-6 h-6 text-amber-400" />}
            title="Character Foundry"
            desc="Pick race, class, skill tree, and attributes. Canonical grudge6 mesh presets."
            cta="Start building"
            primary
            onClick={() => navigate("/foundry")}
          />
          <ActionCard
            icon={<Users className="w-6 h-6 text-sky-400" />}
            title="Prefab Roster"
            desc="24 tuned Warlord heroes — load a prefab straight into the viewer."
            cta="Browse roster"
            onClick={() => navigate("/roster")}
          />
        </div>

        <div className="rpg-frame p-5 flex flex-col gap-4">
          <div className="text-[11px] uppercase tracking-wider text-amber-200/50 font-display">
            Production pipeline
          </div>
          <ol className="text-sm text-slate-400 space-y-2 list-decimal list-inside">
            <li>
              <span className="text-amber-100/90">Foundry</span> — pick race (starts unarmed)
            </li>
            <li>
              <span className="text-amber-100/90">Enter Tutorial</span> — save + shipwreck island (not the lab viewer)
            </li>
            <li>
              <span className="text-slate-500">Optional:</span> Lab Viewer for gear / combat testing
            </li>
            <li>
              <span className="text-amber-100/90">Play</span> — Warlords home island, world map, seas
            </li>
          </ol>
          <div className="flex flex-wrap gap-3 pt-1">
            <PipelineChip icon={<Shield className="w-3.5 h-3.5" />} label="Island RTS" />
            <PipelineChip icon={<Ship className="w-3.5 h-3.5" />} label="World map & seas" />
            <PipelineChip icon={<Sparkles className="w-3.5 h-3.5" />} label="Auto-harvest" />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          {!signedIn && (
            <button
              onClick={() => window.location.assign(buildLoginUrl())}
              className="rpg-btn-tex flex items-center gap-2 px-5 py-2 font-display font-bold text-sm"
            >
              <LogIn className="w-4 h-4" /> Sign in with Grudge ID
            </button>
          )}
          <a
            href={playUrl}
            className="flex items-center gap-2 px-5 py-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 text-emerald-200 font-display font-bold text-sm hover:bg-emerald-500/20 transition"
          >
            <Swords className="w-4 h-4" /> Play Warlords now
          </a>
        </div>
      </main>
    </div>
  );
}

function ActionCard({
  icon,
  title,
  desc,
  cta,
  onClick,
  primary = false,
}: {
  icon: ReactNode;
  title: string;
  desc: string;
  cta: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rpg-frame p-5 text-left flex flex-col gap-3 transition hover:brightness-110 ${
        primary ? "ring-1 ring-amber-500/30" : ""
      }`}
    >
      <div className="flex items-center gap-3">
        {icon}
        <span className="font-display font-bold text-amber-100">{title}</span>
      </div>
      <p className="text-[12px] text-slate-400 leading-relaxed flex-1">{desc}</p>
      <span className="text-[11px] font-display uppercase tracking-wider text-amber-300/80">{cta} →</span>
    </button>
  );
}

function PipelineChip({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/70 border border-amber-500/15 text-[10px] text-slate-400">
      {icon}
      {label}
    </span>
  );
}