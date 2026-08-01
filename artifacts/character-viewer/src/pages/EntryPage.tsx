/**
 * My Heroes — production hub for character.grudge-studio.com
 *
 * Warlords era: FULL-BLEED Three.js cinema (not a small framed widget).
 * Overlay UI only — no duplicated page stacks. 4 deck slots, AI engagement
 * selection, enter live play destinations.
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
import { EraFourSlotScene } from "../components/EraFourSlotScene";
import { WarlordsAirshipCinema } from "../components/airship/WarlordsAirshipCinema";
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
import { readCreateHandoffFromUrl } from "../lib/warlordsCreate";
import { setActiveCharacterLocal } from "../lib/studioLinks";
import { listVoxelArmorSets } from "../lib/voxelMinecraftArmor";

const PLAY_DESTS: {
  id: WarlordsPlayDest;
  label: string;
  hint: string;
  icon: ReactNode;
}[] = [
  {
    id: "airship",
    label: "Airship",
    hint: "Warlords era character scene · then home island",
    icon: <Ship className="w-4 h-4" />,
  },
  {
    id: "home_island",
    label: "Home Island",
    hint: "Large 3D base · immediate after first character",
    icon: <Home className="w-4 h-4" />,
  },
  {
    id: "zone",
    label: "Open Zone",
    hint: "Haven Shore · NPCs · vendors · AI faction areas",
    icon: <Map className="w-4 h-4" />,
  },
  {
    id: "lobby",
    label: "Lobby",
    hint: "Pirate islands lobby · factions · multiplayer staging",
    icon: <Swords className="w-4 h-4" />,
  },
  {
    id: "tutorial",
    label: "Tutorial (optional)",
    hint: "Shipwreck side path · not required for home island",
    icon: <Ship className="w-4 h-4" />,
  },
  {
    id: "world",
    label: "World Map",
    hint: "World runtime / sector map",
    icon: <Map className="w-4 h-4" />,
  },
];

/**
 * Primary Warlords create = Captain's quarters Foundry
 * (race / class / name / stats → Railway UUID + cNFT mint).
 */
function launchFoundryCreate(slot?: number): void {
  const u = new URL("/foundry", window.location.origin);
  u.searchParams.set("era", "warlords");
  u.searchParams.set("from", "captain_quarters");
  u.searchParams.set("cabin", "1");
  if (slot != null && Number.isFinite(slot)) u.searchParams.set("slot", String(slot));
  window.location.assign(u.pathname + u.search);
}

export function EntryPage() {
  const [, navigate] = useLocation();
  const [era, setEra] = useState<GameEra>(() => readStoredEra());
  const [signedIn, setSignedIn] = useState(isAuthenticated());
  const [heroes, setHeroes] = useState<SavedCharacter[]>([]);
  const [account, setAccount] = useState<EngineAccount | null>(null);
  const [bagCount, setBagCount] = useState(0);
  const [engineOk, setEngineOk] = useState<boolean | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [dest, setDest] = useState<WarlordsPlayDest>("airship");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  /** Warlords hub: airship deck (fly-in) default → circle opens captain's quarters. */
  const [hubView, setHubView] = useState<"deck" | "cabin">("deck");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const handoff = readCreateHandoffFromUrl(params.toString());

    if (handoff.characterId) {
      persistEra("warlords");
      setEra("warlords");
      void (async () => {
        try {
          await activateCharacter(handoff.characterId!, "warlords").catch(() => {});
          setActiveCharacterLocal(handoff.characterId!);
          const session = await loadEngineSession("warlords");
          applySession(session, "warlords");
          const idx = session.characters.findIndex((c) => c.id === handoff.characterId);
          if (idx >= 0) setSelectedIndex(idx);
          else if (handoff.slot != null) setSelectedIndex(handoff.slot);
        } catch {
          /* roster reload still runs */
        }
        const clean = new URL(window.location.href);
        ["characterId", "character_id", "id", "from", "mode", "cnft"].forEach((k) =>
          clean.searchParams.delete(k),
        );
        clean.searchParams.set("era", "warlords");
        window.history.replaceState({}, "", clean.pathname + clean.search);
      })();
      return;
    }

    if (params.get("mode") === "create") {
      const e = params.get("era")
        ? normalizeGameEra(params.get("era"))
        : readStoredEra();
      persistEra(e);
      const slotRaw = params.get("slot");
      const slot =
        slotRaw != null && !Number.isNaN(Number(slotRaw)) ? Number(slotRaw) : undefined;
      // Warlords primary: grudge6 modular Foundry (WCS only if ?create=wcs)
      if (e === "warlords" || ERA_META[e].createKind === "foundry") {
        if (params.get("create") === "wcs") {
          void import("../lib/warlordsCreate").then(({ launchWarlordsCreate }) => {
            launchWarlordsCreate({ slot });
          });
          return;
        }
        const q = new URLSearchParams({ era: e });
        if (slot != null) q.set("slot", String(slot));
        navigate(`/foundry?${q.toString()}`, { replace: true });
        return;
      }
      if (ERA_META[e].createKind === "wcs") {
        void import("../lib/warlordsCreate").then(({ launchWarlordsCreate }) => {
          launchWarlordsCreate({ slot });
        });
        return;
      }
    }
    // Honor ?era=warlords without trapping into create
    if (params.get("era")) {
      const e = normalizeGameEra(params.get("era"));
      persistEra(e);
      setEra(e);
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
  // Free create: 4 heroes per era — ignore characterTokens economy.
  const heroesOnDeck = heroes.filter(Boolean).length;
  const slotsFull = heroesOnDeck >= ERA_SLOT_COUNT;
  const isWarlords = era === "warlords";

  const switchEra = (next: GameEra) => {
    persistEra(next);
    setEra(next);
    setError(null);
    setSelectedIndex(null);
  };

  const onCreateSlot = (index: number) => {
    setError(null);
    if (slotsFull) {
      setError(
        `You already have ${ERA_SLOT_COUNT} heroes for this era. Select one to play or free a slot first.`,
      );
      return;
    }
    // Warlords: deck fly-in first; empty circle → cabin; cabin + create → Foundry wizard
    if (era === "warlords" || eraMeta.createKind === "foundry") {
      if (new URLSearchParams(window.location.search).get("create") === "wcs") {
        void import("../lib/warlordsCreate").then(({ launchWarlordsCreate }) => {
          if (!signedIn) {
            window.location.assign(buildLoginUrl(window.location.href));
            return;
          }
          launchWarlordsCreate({ slot: index });
        });
        return;
      }
      setSelectedIndex(index);
      if (hubView === "cabin") {
        launchFoundryCreate(index);
      } else {
        // Deck pad / empty slot → captain's quarters first (not dark wall as hub)
        setHubView("cabin");
      }
      return;
    }
    if (eraMeta.createKind === "wcs") {
      if (!signedIn) {
        window.location.assign(buildLoginUrl(window.location.href));
        return;
      }
      void import("../lib/warlordsCreate").then(({ launchWarlordsCreate }) => {
        launchWarlordsCreate({ slot: index });
      });
      return;
    }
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
      setActiveCharacterLocal(selected.id);
      // Warlords → client destinations; other eras → their play URL + characterId
      if (era === "warlords") {
        enterWarlordsWithCharacter(selected.id, dest, { sector: "haven_shore" });
        return;
      }
      const base = eraMeta.playUrl;
      const join = base.includes("?") || base.includes("#") ? "&" : "?";
      // Hash routers (mine.grudge-studio.com/#/play) need query before hash when possible
      if (base.includes("#/")) {
        const [origin, hash] = base.split("#");
        window.location.assign(
          `${origin}#${hash}${hash.includes("?") ? "&" : "?"}characterId=${encodeURIComponent(selected.id)}&era=${era}&from=gcs`,
        );
      } else {
        window.location.assign(
          `${base}${join}characterId=${encodeURIComponent(selected.id)}&era=${era}&from=gcs`,
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not enter play");
      setBusy(false);
    }
  };

  // ── WARLORDS: airship fly-in (deck + pirates) → circle opens captain's quarters ──
  if (isWarlords) {
    const crewSlots = slots.map((h) =>
      h
        ? {
            id: h.id,
            name: h.name || "Hero",
            raceId: h.raceId,
            classId: h.classId,
            level: h.level,
            avatarUrl: (h as { avatarUrl?: string }).avatarUrl,
          }
        : null,
    );
    return (
      <div className="fixed inset-0 w-full h-full overflow-hidden bg-[#0a0604] text-slate-100">
        {hubView === "cabin" ? (
          <CaptainsQuartersCinema
            slots={crewSlots}
            selectedIndex={selectedIndex}
            onSelectSlot={(i) => {
              setSelectedIndex(i);
              setError(null);
            }}
            onCreateSlot={onCreateSlot}
            onEnterPlay={() => void enterPlay()}
            className="z-0"
          />
        ) : (
          <WarlordsAirshipCinema
            slots={crewSlots}
            selectedIndex={selectedIndex}
            onSelectSlot={(i) => {
              setSelectedIndex(i);
              setError(null);
            }}
            onCreateSlot={(i) => {
              // Empty deck pad → captain's quarters (onCreateSlot handles hub switch)
              onCreateSlot(i);
            }}
            onEnterPlay={() => void enterPlay()}
            minimalChrome
            showSlotCircles={false}
            showEditButton={false}
            showCombatHud={false}
            showBottomActions={false}
            className="z-0"
          />
        )}

        {/* Top chrome: menu · 4 hero circles · account */}
        <div className="absolute top-0 left-0 right-0 z-30 pointer-events-none">
          <div className="pointer-events-auto flex items-center justify-between gap-2 px-3 py-2 bg-gradient-to-b from-black/90 via-black/50 to-transparent">
            <button
              type="button"
              onClick={() => setNavOpen((v) => !v)}
              className="text-[10px] font-display uppercase tracking-wider px-2 py-1 rounded border border-amber-500/30 bg-black/55 text-amber-100/90 shrink-0"
            >
              Menu
            </button>

            {/* Canonical 4-slot circles */}
            <div className="flex flex-col items-center gap-1 min-w-0">
              <div className="font-display text-sm sm:text-base font-bold tracking-[0.28em] text-amber-50/95 drop-shadow">
                THE GRUDGE
              </div>
              <div className="flex gap-2 sm:gap-3">
                {slots.map((hero, i) => {
                  const sel = selectedIndex === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      title={
                        hero
                          ? `${hero.name} · select · open captain's quarters`
                          : `Slot ${i + 1} empty · Captain's quarters create`
                      }
                      onClick={() => {
                        if (hero) {
                          setSelectedIndex(i);
                          setError(null);
                          // Filled circle → captain's quarters with that hero staged
                          setHubView("cabin");
                        } else {
                          setHubView("cabin");
                          onCreateSlot(i);
                        }
                      }}
                      className={
                        "w-11 h-11 sm:w-13 sm:h-13 rounded-full border-2 flex items-center justify-center text-[11px] font-bold uppercase transition shadow-lg " +
                        (sel
                          ? "border-amber-400 bg-amber-500/40 text-amber-50 ring-2 ring-amber-300/50"
                          : hero
                            ? "border-sky-400/70 bg-black/60 text-sky-100 hover:border-sky-300"
                            : "border-white/35 bg-black/50 text-white/80 hover:border-amber-300/80")
                      }
                    >
                      {hero ? (
                        <span className="flex flex-col items-center leading-none gap-0.5 px-0.5">
                          <span>{i + 1}</span>
                          <span className="text-[7px] font-normal normal-case opacity-85 max-w-[2.5rem] truncate">
                            {hero.name}
                          </span>
                        </span>
                      ) : (
                        "+"
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-[9px] uppercase tracking-[0.2em] text-amber-100/55 font-display">
                {hubView === "cabin"
                  ? "Captain's quarters · back to airship below"
                  : "Airship · click circle → captain's quarters"}
              </p>
              {hubView === "cabin" && (
                <button
                  type="button"
                  onClick={() => setHubView("deck")}
                  className="mt-1 text-[10px] uppercase tracking-wider px-3 py-1 rounded-full border border-amber-400/50 bg-black/60 text-amber-100 hover:bg-amber-500/20"
                >
                  ← Back to airship
                </button>
              )}
            </div>

            <div className="text-[10px] font-mono text-amber-100/60 shrink-0 text-right">
              {signedIn ? getDisplayName() || "Player" : "Guest"}
            </div>
          </div>
          {navOpen && (
            <div className="pointer-events-auto mx-3 mt-1 rounded-lg border border-amber-800/40 bg-black/90 p-2 max-w-md">
              <StudioWorkspaceNav />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {GAME_ERAS.map((e) => {
                  const m = ERA_META[e];
                  const on = era === e;
                  return (
                    <button
                      key={e}
                      type="button"
                      onClick={() => switchEra(e)}
                      className={`px-2.5 py-1 rounded text-[10px] font-display uppercase tracking-wider border transition ${
                        on
                          ? "border-amber-400/60 bg-amber-500/20 text-amber-50"
                          : "border-white/10 bg-black/40 text-slate-400 hover:text-amber-100"
                      }`}
                    >
                      {m.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom HUD — destinations only (scene owns selection chrome) */}
        <div className="absolute bottom-0 left-0 right-0 z-30 pointer-events-none">
          <div className="pointer-events-auto mx-auto max-w-4xl px-3 pb-3 pt-12 bg-gradient-to-t from-black/95 via-black/60 to-transparent">
            {!signedIn && (
              <div className="mb-2 flex flex-col sm:flex-row items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-black/75 p-3">
                <p className="text-sm text-slate-200 text-center sm:text-left">
                  Sign in — your 4 Warlords heroes load as living crew on The Grudge.
                </p>
                <a
                  href={buildLoginUrl(window.location.href)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded border border-amber-600/50 bg-gradient-to-b from-[#5a2818] to-[#2a0e08] font-display text-sm uppercase tracking-wider text-amber-50"
                >
                  <LogIn className="w-4 h-4" /> Sign in
                </a>
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-1.5 mb-2">
              {PLAY_DESTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDest(d.id)}
                  title={d.hint}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[11px] font-display uppercase tracking-wider border backdrop-blur-sm ${
                    dest === d.id
                      ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100"
                      : "border-amber-500/20 bg-black/50 text-slate-300 hover:text-amber-100"
                  }`}
                >
                  {d.icon}
                  {d.label}
                </button>
              ))}
            </div>

            {error && <p className="text-sm text-red-400 text-center mb-2">{error}</p>}

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                disabled={busy || !selected}
                onClick={() => void enterPlay()}
                className="px-8 py-3 rounded-md font-display text-sm uppercase tracking-wider bg-gradient-to-b from-amber-600 to-amber-900 text-amber-50 border border-amber-400/40 shadow-[0_0_28px_rgba(246,201,69,0.3)] disabled:opacity-40"
              >
                {busy ? "Entering…" : "Enter live play"}
              </button>
              <button
                type="button"
                disabled={slotsFull}
                onClick={() => onCreateSlot(selectedIndex ?? heroes.length)}
                className="px-5 py-3 rounded-md border border-amber-500/30 bg-black/55 font-display text-sm uppercase tracking-wider text-amber-100/90 hover:bg-amber-500/10 disabled:opacity-40"
              >
                {slotsFull ? "Slots full" : "+ Board crew"}
              </button>
            </div>

            <p className="text-center text-[10px] text-white/40 mt-1.5">
              {heroesOnDeck}/{ERA_SLOT_COUNT} free heroes · helm · quarterdeck · mid stairs · captain&apos;s door
              {" · "}empty → Foundry (no tokens)
              {engineOk != null ? (engineOk ? " · Engine online" : " · Engine offline") : ""}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Voxel / Nexus / Armada: existing EraFourSlotScene only ───────────
  // Puter grudgewar is a separate 2D game — do NOT invent Foundry 3D "puter clones".
  // Voxel 4-slot product scene already exists: EraFourSlotScene (era contract).
  const isVoxel = era === "voxel";
  const armorSets = isVoxel ? listVoxelArmorSets() : [];

  return (
    <div className="min-h-screen w-full text-slate-100 flex flex-col relative overflow-hidden bg-[#07090f]">
      <div className="relative z-10 flex flex-col min-h-screen">
        <StudioWorkspaceNav />
        <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-4 py-5 flex flex-col gap-5 w-full">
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
                      ? isVoxel
                        ? "border-emerald-400/60 bg-emerald-500/15 text-emerald-50"
                        : "border-amber-400/60 bg-amber-500/15 text-amber-50"
                      : "border-white/10 bg-black/40 text-slate-400"
                  }`}
                >
                  {m.shortLabel}
                </button>
              );
            })}
          </div>

          {!signedIn ? (
            <div className="forge-panel p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-sm text-slate-300">
                Sign in to load heroes for this era.
                {isVoxel && (
                  <span className="block text-[11px] text-emerald-200/70 mt-1">
                    Voxel 4-slot scene (EraFourSlotScene). Puter GrudgeWar is 2D — play there or mine.grudge-studio.com.
                    Armor catalog: {armorSets.map((a) => a.label).join(", ")}.
                  </span>
                )}
              </p>
              <a
                href={buildLoginUrl(window.location.href)}
                className="forge-btn-create px-5 py-2 font-display text-sm uppercase tracking-wider inline-flex items-center gap-2"
              >
                <LogIn className="w-4 h-4" /> Sign in
              </a>
            </div>
          ) : null}

          {/* The 4-character era scene we already built — do not replace with ad-hoc plates */}
          <EraFourSlotScene
            era={era}
            slots={slots}
            selectedIndex={selectedIndex}
            onSelectSlot={(i) => {
              setSelectedIndex(i);
              setError(null);
            }}
            onCreateSlot={onCreateSlot}
            fullBleed={isVoxel}
          />

          <section className="forge-panel p-4 flex flex-col gap-3">
            {selected && (
              <div className="text-center">
                <div className="font-display text-lg tracking-wider text-amber-100">
                  {selected.name?.toUpperCase()}
                </div>
                <div className="text-xs text-slate-400 capitalize">
                  {selected.raceId} · {selected.classId} · Lv {selected.level ?? 20}
                </div>
              </div>
            )}
            {error && <p className="text-sm text-red-400 text-center">{error}</p>}
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                disabled={busy || !selected}
                onClick={() => void enterPlay()}
                className="forge-btn-create px-6 py-2.5 font-display text-sm uppercase tracking-wider disabled:opacity-40"
              >
                {busy ? "Entering…" : isVoxel ? "Enter voxel play" : "Enter live play"}
              </button>
              <button
                type="button"
                onClick={() => onCreateSlot(selectedIndex ?? heroes.length)}
                className="px-5 py-2.5 rounded-md border border-white/15 bg-black/40 font-display text-sm uppercase tracking-wider"
              >
                + Add slot
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
