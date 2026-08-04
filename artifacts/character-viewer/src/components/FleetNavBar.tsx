import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { LogIn, LogOut, Hammer, Swords, Users, ExternalLink } from "lucide-react";
import {
  GAME_ERAS,
  ERA_META,
  readStoredEra,
  persistEra,
  type GameEra,
} from "../lib/gameEras";
import {
  isAuthenticated,
  getDisplayName,
  getGrudgeId,
  buildLoginUrl,
  logout,
  ensureFleetSession,
} from "../lib/fleetAuth";
import { playUrlForReturn } from "../lib/returnTo";

interface FleetNavBarProps {
  subtitle?: string;
  /** Hide era tabs on compact headers (viewer). */
  compact?: boolean;
}

export function FleetNavBar({
  subtitle = "Engine Account · Character Studio",
  compact = false,
}: FleetNavBarProps) {
  const [, navigate] = useLocation();
  const [era, setEra] = useState<GameEra>(readStoredEra());
  const [signedIn, setSignedIn] = useState(isAuthenticated());
  const [name, setName] = useState(getDisplayName());

  useEffect(() => {
    const refresh = () => {
      setSignedIn(isAuthenticated());
      const id = getGrudgeId();
      const display = getDisplayName();
      setName(id && display ? `${display}` : display);
    };
    refresh();
    void ensureFleetSession().then(refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("grudge:auth:ready", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("grudge:auth:ready", refresh);
    };
  }, []);

  const selectEra = (next: GameEra) => {
    persistEra(next);
    setEra(next);
  };

  const playUrl = playUrlForReturn();

  return (
    <header className="relative rpg-panel border-b border-amber-500/25">
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-px rpg-rule" />
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex flex-col leading-none min-w-0">
          <span className="font-display font-extrabold text-ember-glow tracking-[0.2em] text-lg sm:text-xl">
            GRUDGE WARLORDS
          </span>
          <span className="text-[10px] uppercase tracking-[0.35em] text-amber-200/60 truncate">
            {subtitle}
          </span>
        </div>

        {!compact && (
          <div className="flex flex-wrap items-center gap-1.5">
            {GAME_ERAS.map((e) => {
              const meta = ERA_META[e];
              const slots = meta.slotCount;
              return (
                <button
                  key={e}
                  type="button"
                  onClick={() => selectEra(e)}
                  title={`${meta.description} · ${meta.pipeline} · ${slots} slot${slots === 1 ? "" : "s"}`}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-display font-semibold uppercase tracking-wide border transition ${
                    era === e
                      ? "bg-amber-500/15 text-amber-100 border-amber-400/50"
                      : "bg-slate-900/50 border-amber-500/15 text-slate-500 hover:text-amber-200"
                  } ${!meta.charactersEnabled ? "opacity-60" : ""}`}
                >
                  {meta.shortLabel}
                  <span className="ml-1 opacity-70 font-mono normal-case">
                    {slots > 0 ? `×${slots}` : "—"}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <nav className="flex flex-wrap items-center gap-3 sm:gap-4">
          {signedIn ? (
            <span className="text-[10px] text-amber-200/70 font-display hidden sm:inline">
              {name}
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => {
              window.history.replaceState({}, "", "/");
              navigate("/");
            }}
            className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition"
          >
            <Users className="w-3.5 h-3.5" /> My Heroes
          </button>
          <button
            type="button"
            onClick={() => navigate("/foundry")}
            className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition"
          >
            <Hammer className="w-3.5 h-3.5" /> Create
          </button>

          <a
            href={playUrl}
            className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-emerald-300/90 hover:text-emerald-200 transition"
          >
            <Swords className="w-3.5 h-3.5" /> Live Play
            <ExternalLink className="w-3 h-3 opacity-60" />
          </a>

          {signedIn ? (
            <button
              onClick={() => {
                logout();
                setSignedIn(false);
              }}
              className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-500 hover:text-rose-300 transition"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign out
            </button>
          ) : (
            <button
              onClick={() => window.location.assign(buildLoginUrl())}
              className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-sky-300/90 hover:text-sky-200 transition"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign in
            </button>
          )}
        </nav>
      </div>
    </header>
  );
}