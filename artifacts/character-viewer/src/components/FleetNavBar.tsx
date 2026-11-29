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
  isRealSignedIn,
  isGuestSession,
  getDisplayName,
  getGrudgeId,
  buildLoginUrl,
  buildForceLoginUrl,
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
  const [realIn, setRealIn] = useState(isRealSignedIn());
  const [guest, setGuest] = useState(isGuestSession());
  const [name, setName] = useState(getDisplayName());

  useEffect(() => {
    const refresh = () => {
      setRealIn(isRealSignedIn());
      setGuest(isGuestSession());
      const display = getDisplayName();
      const id = getGrudgeId();
      setName(display || id || "Player");
    };
    refresh();
    void ensureFleetSession().then(refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("grudge:auth:ready", refresh);
    window.addEventListener("grudge:auth:logout", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("grudge:auth:ready", refresh);
      window.removeEventListener("grudge:auth:logout", refresh);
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

        <nav className="flex flex-wrap items-center gap-2 sm:gap-3">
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

          {/* Auth cluster — always buttons (name opens switch; guest/out → force login) */}
          {realIn ? (
            <>
              <button
                type="button"
                onClick={() => window.location.assign(buildLoginUrl())}
                title={`Signed in as ${name} · ${getGrudgeId() || "Grudge ID"} · click to switch account`}
                className="inline-flex items-center gap-1.5 max-w-[10rem] px-2.5 py-1 rounded-md border border-amber-400/45 bg-amber-500/15 text-[11px] font-display uppercase tracking-wider text-amber-50 hover:bg-amber-500/25 transition"
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{name}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  logout();
                  setRealIn(false);
                  setGuest(false);
                  setName("Player");
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-rose-500/30 text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-rose-200 hover:border-rose-400/50 transition"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign out
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  if (guest) logout();
                  window.location.assign(buildForceLoginUrl());
                }}
                title="Sign in with Discord, Puter, or wallet — not guest"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-sky-400/50 bg-sky-950/60 text-[11px] font-display uppercase tracking-wider text-sky-100 hover:bg-sky-900/80 transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                {guest ? "Account login" : "Sign in"}
              </button>
              {guest ? (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setRealIn(false);
                    setGuest(false);
                    setName("Player");
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-white/15 text-[11px] font-display uppercase tracking-wider text-slate-500 hover:text-rose-200 transition"
                >
                  <LogOut className="w-3.5 h-3.5" /> Leave guest
                </button>
              ) : null}
            </>
          )}
        </nav>
      </div>
    </header>
  );
}