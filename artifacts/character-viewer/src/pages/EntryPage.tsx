/**
 * My Heroes — production hub for character.grudge-studio.com
 *
 * Warlords era: FULL-BLEED Three.js cinema (not a small framed widget).
 * Overlay UI only — no duplicated page stacks. 4 deck slots, AI engagement
 * selection, enter live play destinations.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { VoxelPartyScene } from "../components/voxel/VoxelPartyScene";
import { FloatingIslandsCinema } from "../components/airship/FloatingIslandsCinema";
import {
  readStoredEra,
  persistEra,
  normalizeGameEra,
  ERA_META,
  GAME_ERAS,
  ERA_SLOT_COUNT,
  VOXEL_PLAY_DESTS,
  voxelDestUrl,
  type GameEra,
  type VoxelPlayDest,
} from "../lib/gameEras";
import {
  isRealSignedIn,
  isGuestSession,
  buildForceLoginUrl,
  getDisplayName,
  logout,
} from "../lib/fleetAuth";
import { activateCharacter, createCharacter, type SavedCharacter } from "../lib/grudgeAPI";
import {
  loadEngineSession,
  activeCharacterIdFromAccount,
  probeEngineAccountDb,
  type EngineAccount,
  type EngineCharacter,
  type EngineNft,
  type EngineSession,
} from "../lib/engineAccount";
import { pipelineForEra } from "../lib/eraCharacterContract";
import { enterWarlordsWithCharacter } from "../lib/launchToGame";
import type { WarlordsPlayDest } from "../lib/studioLinks";
import { readCreateHandoffFromUrl } from "../lib/warlordsCreate";
import { setActiveCharacterLocal } from "../lib/studioLinks";
import { listVoxelArmorSets } from "../lib/voxelMinecraftArmor";
import { voxelEraKitBySlot } from "../lib/voxelEraFour";
import { AccountLibraryPanel } from "../components/AccountLibraryPanel";
import { CopyId } from "../components/CopyId";
import { heroLine, heroLook, pickCrew } from "../lib/accountHeroes";
import {
  createFoundryUrl,
  preferredLoginReturnUrl,
} from "../lib/foundryLanding";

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
 * Primary Warlords create = clean Foundry URL (race/class/name → Railway + cNFT).
 * Never captain_quarters cabin deep-link as product landing.
 */
function launchFoundryCreate(slot?: number, era: GameEra = "warlords"): void {
  window.location.assign(createFoundryUrl({ era, slot }));
}

export function EntryPage() {
  const [, navigate] = useLocation();
  const [era, setEra] = useState<GameEra>(() => readStoredEra());
  /** Real Grudge account only — guest is not "signed in" for hub product UI. */
  const [signedIn, setSignedIn] = useState(isRealSignedIn());
  const [guestMode, setGuestMode] = useState(isGuestSession());
  const [heroes, setHeroes] = useState<SavedCharacter[]>([]);
  const [account, setAccount] = useState<EngineAccount | null>(null);
  const [bagCount, setBagCount] = useState(0);
  const [engineOk, setEngineOk] = useState<boolean | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [dest, setDest] = useState<WarlordsPlayDest>("airship");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [charactersByEra, setCharactersByEra] = useState<
    Partial<Record<GameEra, EngineCharacter[]>>
  >({});
  const [inventory, setInventory] = useState<unknown[]>([]);
  const [resources, setResources] = useState<Record<string, unknown>>({});
  const [nfts, setNfts] = useState<EngineNft[]>([]);
  const [wallet, setWallet] = useState<Record<string, unknown> | null>(null);
  const [spawn, setSpawn] = useState<EngineSession["spawn"]>(null);
  const [rosterError, setRosterError] = useState<string | null>(null);
  const [loadingHeroes, setLoadingHeroes] = useState(true);
  /** A hero picked in the account panel. Switching era loads again, and that must not change the choice. */
  const pickedRef = useRef<string | null>(null);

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
        } catch {
          /* still go to combat lobby */
        }
        const u = new URL("https://grudgewarlords.com/combat");
        u.searchParams.set("era", "warlords");
        u.searchParams.set("entry", "warlords_play");
        u.searchParams.set("from", "gcs");
        u.searchParams.set("characterId", handoff.characterId!);
        window.location.replace(u.href);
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
        navigate(createFoundryUrl({ era: e, slot }), { replace: true });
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

    // Stay on this hub so the account's era characters are visible.
    // Enter play (not hub load) sends Warlords → combat and Voxel → GRUDOX.
    // Open library from ?library=1 or ?tab=inventory
    if (params.get("library") === "1" || params.get("tab") === "inventory") {
      setLibraryOpen(true);
    }
    const d = params.get("dest") as WarlordsPlayDest | null;
    if (d && PLAY_DESTS.some((p) => p.id === d)) setDest(d);
  }, [navigate]);

  const applySession = (session: EngineSession, forEra: GameEra) => {
    // Prefer real-account detection over any-token "authenticated"
    setSignedIn(isRealSignedIn() || (session.authenticated && !isGuestSession()));
    setGuestMode(isGuestSession());
    setAccount(session.account);
    setBagCount(session.inventory.length);
    setInventory(session.inventory || []);
    setResources(session.resources || {});
    setNfts(session.nfts || []);
    setWallet(session.wallet || null);
    setCharactersByEra(session.charactersByEra || {});
    setSpawn(session.spawn ?? null);
    setRosterError(session.rosterError ?? null);
    setLoadingHeroes(false);
    const picked = session.characters.some((c) => c.id === pickedRef.current) ? pickedRef.current : null;
    const active = picked || activeCharacterIdFromAccount(session.account, forEra);
    const list = pickCrew(session.characters, active) as SavedCharacter[];
    setHeroes(list);
    const activeId = active || list[0]?.id || null;
    const idx = activeId ? list.findIndex((h) => h.id === activeId) : list[0] ? 0 : null;
    setSelectedIndex(idx !== null && idx >= 0 ? idx : list[0] ? 0 : null);
  };

  useEffect(() => {
    let cancelled = false;
    setLoadingHeroes(true);
    (async () => {
      const health = await probeEngineAccountDb();
      if (!cancelled) setEngineOk(health.ok);
      const session = await loadEngineSession(era);
      if (cancelled) return;
      applySession(session, era);
    })();
    const onAuth = () => {
      setSignedIn(isRealSignedIn());
      setGuestMode(isGuestSession());
      void loadEngineSession(era).then((s) => {
        if (!cancelled) applySession(s, era);
      });
    };
    window.addEventListener("grudge:auth:ready", onAuth);
    window.addEventListener("grudge:auth:logout", onAuth);
    window.addEventListener("storage", onAuth);
    return () => {
      cancelled = true;
      window.removeEventListener("grudge:auth:ready", onAuth);
      window.removeEventListener("grudge:auth:logout", onAuth);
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

  const mintVoxelCharacter = async (index: number) => {
    if (!signedIn) {
      window.location.assign(buildForceLoginUrl(preferredLoginReturnUrl("voxel")));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const kit = voxelEraKitBySlot(index);
      const saved = await createCharacter({
        name: kit.name.slice(0, 32),
        raceId: kit.raceId,
        classId: kit.id,
        gameEra: "voxel",
        slotIndex: index,
        model3d: {
          baseModelId: kit.id,
          equippedMeshes: {},
          weaponSlots: {},
          gameEra: "voxel",
          renderPipeline: "voxel",
          sourceUrl: kit.file,
        },
      });
      console.info("[voxel-era] character minted", {
        characterId: saved.id,
        grudgeCode: saved.grudgeCode,
        account: getDisplayName(),
        era: "voxel",
        kit: kit.id,
        slot: index,
        file: kit.file,
      });
      await activateCharacter(saved.id, "voxel").catch(() => {});
      setActiveCharacterLocal(saved.id);
      const session = await loadEngineSession("voxel");
      applySession(session, "voxel");
      setSelectedIndex(index);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create voxel character");
    } finally {
      setBusy(false);
    }
  };

  const onCreateSlot = (index: number) => {
    setError(null);
    if (slotsFull) {
      setError(
        `This era already has ${ERA_SLOT_COUNT} characters. Select one to play or free a slot.`,
      );
      return;
    }
    if (era === "voxel") {
      void mintVoxelCharacter(index);
      return;
    }
    // Warlords: empty slot → Foundry create on floating-islands hub
    if (era === "warlords" || eraMeta.createKind === "foundry") {
      if (new URLSearchParams(window.location.search).get("create") === "wcs") {
        void import("../lib/warlordsCreate").then(({ launchWarlordsCreate }) => {
          if (!signedIn) {
            window.location.assign(buildForceLoginUrl(window.location.href));
            return;
          }
          launchWarlordsCreate({ slot: index });
        });
        return;
      }
      setSelectedIndex(index);
      launchFoundryCreate(index, era);
      return;
    }
    if (eraMeta.createKind === "wcs") {
      if (!signedIn) {
        window.location.assign(buildForceLoginUrl(window.location.href));
        return;
      }
      void import("../lib/warlordsCreate").then(({ launchWarlordsCreate }) => {
        launchWarlordsCreate({ slot: index });
      });
      return;
    }
    setError(
      `${eraMeta.shortLabel} characters stay on this scene — not Warlords Foundry. Sign in, then tap + (Voxel) or open that era’s game.`,
    );
  };

  const enterPlay = async () => {
    setError(null);
    if (!selected?.id) {
      setError("Select an era character (or tap + to add one).");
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

  const libraryPanel = (
    <AccountLibraryPanel
      open={libraryOpen}
      onClose={() => setLibraryOpen(false)}
      era={era}
      onSwitchEra={switchEra}
      signedIn={signedIn}
      account={account}
      charactersByEra={charactersByEra}
      inventory={inventory}
      resources={resources}
      nfts={nfts}
      wallet={wallet}
      engineOk={engineOk}
      spawn={spawn}
      rosterError={rosterError}
      onSelectHero={(e, characterId) => {
        pickedRef.current = characterId;
        switchEra(e);
        const list = pickCrew(charactersByEra[e] || [], characterId);
        setHeroes(list as SavedCharacter[]);
        const idx = list.findIndex((c) => c.id === characterId);
        if (idx >= 0) setSelectedIndex(idx);
        setLibraryOpen(false);
      }}
      onCreateInEra={(e, slot) => {
        if (e === "warlords" || ERA_META[e].createKind === "foundry") {
          launchFoundryCreate(slot, e);
          return;
        }
        window.location.assign(createFoundryUrl({ era: e, slot }));
      }}
    />
  );

  // ── WARLORDS: islands hub → cuts → 4-hero stage (account library home) ──
  if (isWarlords) {
    const crewSlots = slots.map((h) =>
      h
        ? {
            id: h.id,
            name: h.name || "Hero",
            raceId: h.raceId,
            classId: h.classId,
            level: h.level,
            avatarUrl: h.avatarUrl,
            ...heroLook(h),
          }
        : null,
    );
    return (
      <div className="fixed inset-0 w-full h-full overflow-hidden bg-[#0a0604] text-slate-100">
        {libraryPanel}
        <FloatingIslandsCinema
          className="z-0"
          slots={crewSlots}
          selectedIndex={selectedIndex}
          onSelectSlot={(i) => {
            pickedRef.current = slots[i]?.id ?? null;
            setSelectedIndex(i);
            setError(null);
          }}
          onCreateSlot={(i) => onCreateSlot(i)}
          onEnterPlay={() => void enterPlay()}
        />

        {/* right-11 keeps clear of the Friends bar on the right edge */}
        {/* Top chrome: 4 account slots + create */}
        <div className="absolute top-0 left-0 right-11 z-30 pointer-events-none">
          <div className="flex items-start justify-between gap-2 px-3 py-2 bg-gradient-to-b from-black/90 via-black/40 to-transparent">
            <div className="pointer-events-auto flex gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setNavOpen((v) => !v)}
                className="text-[10px] font-display uppercase tracking-wider px-2 py-1 rounded border border-amber-500/30 bg-black/55 text-amber-100/90"
              >
                Menu
              </button>
              <button
                type="button"
                onClick={() => setLibraryOpen(true)}
                className="text-[10px] font-display uppercase tracking-wider px-2 py-1 rounded border border-sky-500/35 bg-black/55 text-sky-100/90"
                title="Account library · eras · bag · cNFT"
              >
                Account
              </button>
            </div>

            <div className="pointer-events-auto flex flex-col items-center gap-1 min-w-0">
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
                          ? [hero.name, heroLine(hero), hero.grudgeCode].filter(Boolean).join(" · ")
                          : `Slot ${i + 1} empty · create Warlord`
                      }
                      onClick={() => {
                        if (hero) {
                          pickedRef.current = hero.id;
                          setSelectedIndex(i);
                          setError(null);
                        } else {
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
                          <span className="normal-case">L{hero.level ?? 0}</span>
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
                Select hero · empty = create · enter play below
              </p>
            </div>

            <div className="pointer-events-auto shrink-0 pt-0.5 flex flex-col items-end gap-1">
              <button
                type="button"
                onClick={() => {
                  if (signedIn && !guestMode) {
                    setLibraryOpen(true);
                    return;
                  }
                  if (guestMode) logout();
                  window.location.assign(
                    buildForceLoginUrl(preferredLoginReturnUrl(era)),
                  );
                }}
                title={
                  signedIn && !guestMode
                    ? "Account library · bag · heroes"
                    : "Sign in with Grudge ID (Discord / Puter / wallet)"
                }
                className={
                  "inline-flex items-center gap-1.5 text-[10px] font-display uppercase tracking-wider px-2.5 py-1.5 rounded border shadow-md transition " +
                  (signedIn && !guestMode
                    ? "border-amber-400/50 bg-amber-900/50 text-amber-50 hover:bg-amber-800/60 hover:border-amber-300"
                    : "border-sky-500/50 bg-sky-950/70 text-sky-100 hover:bg-sky-900/80 hover:border-sky-300")
                }
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span className="max-w-[7rem] truncate">
                  {signedIn && !guestMode
                    ? (getDisplayName() || "Player").slice(0, 14)
                    : guestMode
                      ? "Account login"
                      : "Sign in"}
                </span>
              </button>
              {(signedIn || guestMode) && (
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setSignedIn(false);
                    setGuestMode(false);
                    setAccount(null);
                    setHeroes([]);
                  }}
                  className="text-[9px] uppercase tracking-wider text-slate-400 hover:text-rose-300 px-1"
                >
                  Sign out
                </button>
              )}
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

        {/* Bottom HUD — destinations; pointer-events only on controls */}
        <div className="absolute bottom-0 left-0 right-11 z-20 pointer-events-none">
          <div className="pointer-events-auto mx-auto max-w-4xl px-3 pb-3 pt-12 bg-gradient-to-t from-black/95 via-black/60 to-transparent">
            {(!signedIn || guestMode) && (
              <div className="mb-2 flex flex-col sm:flex-row items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-black/75 p-3">
                <p className="text-sm text-slate-200 text-center sm:text-left">
                  {guestMode
                    ? "You are on a Guest session — sign in with your Grudge account (Discord / Puter / wallet) to load your heroes and bag."
                    : "Sign in with your Grudge ID to see your own heroes on deck."}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (guestMode) logout();
                      window.location.assign(
                        buildForceLoginUrl(preferredLoginReturnUrl(era)),
                      );
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded border border-amber-600/50 bg-gradient-to-b from-[#5a2818] to-[#2a0e08] font-display text-sm uppercase tracking-wider text-amber-50"
                  >
                    <LogIn className="w-4 h-4" />{" "}
                    {guestMode ? "Account login" : "Sign in"}
                  </button>
                  {guestMode ? (
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setSignedIn(false);
                        setGuestMode(false);
                        setAccount(null);
                        setHeroes([]);
                      }}
                      className="text-[11px] uppercase tracking-wider text-slate-400 hover:text-rose-300"
                    >
                      Leave guest
                    </button>
                  ) : null}
                </div>
              </div>
            )}

            {signedIn && !guestMode && (
              <div
                className="mb-2 rounded-lg border border-amber-500/30 bg-black/90 px-3 py-2 text-center"
                role="status"
                data-testid="selected-hero"
              >
                {rosterError ? (
                  <p className="text-sm text-red-300">{rosterError}</p>
                ) : loadingHeroes ? (
                  <p className="text-sm text-slate-300">Loading your heroes…</p>
                ) : selected ? (
                  <>
                    <p className="text-sm text-amber-50">
                      <span className="font-semibold">{selected.name}</span>
                      <span className="text-slate-300 capitalize"> · {heroLine(selected)}</span>
                      <span className="text-slate-300"> · Level {selected.level ?? 0}</span>
                      {selected.gear?.length ? (
                        <span className="text-slate-300">
                          {" "}· {selected.gear.length} worn item{selected.gear.length > 1 ? "s" : ""}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 flex flex-wrap justify-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                      {selected.grudgeCode && <CopyId label="Code" id={selected.grudgeCode} />}
                      <CopyId label="UUID" id={selected.id} />
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-slate-300">
                    No Warlords heroes on this account yet. Tap + to make your first one.
                  </p>
                )}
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

            <p className="text-center text-[11px] text-white/60 mt-1.5">
              {signedIn && !guestMode
                ? `${heroesOnDeck} of ${ERA_SLOT_COUNT} heroes on deck${
                    (charactersByEra.warlords?.length ?? 0) > heroesOnDeck
                      ? `, ${charactersByEra.warlords!.length} on your account`
                      : ""
                  }${bagCount > 0 ? ` · ${bagCount} items in your bag` : ""}`
                : "Up to four heroes on deck, one account for every Grudge game"}
              {engineOk === false ? " · The account server isn't answering" : ""}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Voxel / Nexus / Armada: EraFourSlotScene + voxel canvas destinations ─
  // Puter grudgewar is a separate 2D game — do NOT invent Foundry 3D "puter clones".
  // Voxel 4-slot product scene: EraFourSlotScene. Destinations → GRUDOX Z-Brawl / Mine-Loader.
  const isVoxel = era === "voxel";
  const armorSets = isVoxel ? listVoxelArmorSets() : [];

  const launchVoxelDest = async (dest: VoxelPlayDest) => {
    setError(null);
    if (dest.id !== "grudox" && !selected?.id) {
      setError("Select a voxel character (or tap +) before entering a GRUDOX game.");
      return;
    }
    setBusy(true);
    try {
      if (selected?.id) {
        await activateCharacter(selected.id, "voxel").catch(() => {});
        setActiveCharacterLocal(selected.id);
      }
      window.location.assign(
        voxelDestUrl(dest, selected?.id, selected?.classId || selected?.raceId),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not launch");
      setBusy(false);
    }
  };

  return (
    <div
      className={
        isVoxel
          ? "fixed inset-0 w-full h-full overflow-hidden bg-[#06140c] text-slate-100"
          : "min-h-screen w-full text-slate-100 flex flex-col relative overflow-hidden bg-[#07090f]"
      }
    >
      {libraryPanel}
      {isVoxel ? (
        /* Full-bleed voxel cinema + on-canvas destination chips (Z-Brawl buildings) */
        <>
          <VoxelPartyScene
            slots={slots}
            selectedIndex={selectedIndex}
            onSelectSlot={(i) => {
              setSelectedIndex(i);
              setError(null);
            }}
            onCreateSlot={onCreateSlot}
            className="absolute inset-0 z-0"
          />
          <div className="absolute top-0 left-0 right-0 z-30 pointer-events-none">
            <div className="flex items-start justify-between gap-2 px-3 py-2 bg-gradient-to-b from-black/90 via-black/45 to-transparent">
              <div className="pointer-events-auto flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setNavOpen((v) => !v)}
                  className="text-[10px] font-display uppercase tracking-wider px-2 py-1 rounded border border-emerald-500/35 bg-black/55 text-emerald-100/90"
                >
                  Menu
                </button>
                <button
                  type="button"
                  onClick={() => setLibraryOpen(true)}
                  className="text-[10px] font-display uppercase tracking-wider px-2 py-1 rounded border border-sky-500/35 bg-black/55 text-sky-100/90"
                >
                  Account
                </button>
              </div>
              <div className="pointer-events-auto text-center min-w-0">
                <div className="font-display text-sm sm:text-base font-bold tracking-[0.22em] text-emerald-50/95">
                  CHOOSE A HERO
                </div>
                <p className="text-[9px] uppercase tracking-[0.18em] text-emerald-100/50">
                  Explorer · Brute · Striker · Skeleton · GRUDOX
                </p>
              </div>
              <div className="pointer-events-auto shrink-0 pt-0.5 flex flex-col items-end gap-1">
                <button
                  type="button"
                  onClick={() => {
                    if (signedIn && !guestMode) {
                      setLibraryOpen(true);
                      return;
                    }
                    if (guestMode) logout();
                    window.location.assign(
                      buildForceLoginUrl(preferredLoginReturnUrl(era)),
                    );
                  }}
                  title={
                    signedIn && !guestMode
                      ? "Account library"
                      : "Sign in with Grudge ID"
                  }
                  className={
                    "inline-flex items-center gap-1.5 text-[10px] font-display uppercase tracking-wider px-2.5 py-1.5 rounded border shadow-md transition " +
                    (signedIn && !guestMode
                      ? "border-emerald-400/50 bg-emerald-900/50 text-emerald-50 hover:bg-emerald-800/60"
                      : "border-sky-500/50 bg-sky-950/70 text-sky-100 hover:bg-sky-900/80")
                  }
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" />
                  <span className="max-w-[7rem] truncate">
                    {signedIn && !guestMode
                      ? (getDisplayName() || "Player").slice(0, 14)
                      : guestMode
                        ? "Account login"
                        : "Sign in"}
                  </span>
                </button>
                {(signedIn || guestMode) && (
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setSignedIn(false);
                      setGuestMode(false);
                      setAccount(null);
                      setHeroes([]);
                    }}
                    className="text-[9px] uppercase tracking-wider text-slate-400 hover:text-rose-300 px-1"
                  >
                    Sign out
                  </button>
                )}
              </div>
            </div>
            {navOpen && (
              <div className="pointer-events-auto mx-3 mt-1 rounded-lg border border-emerald-800/40 bg-black/90 p-2 max-w-md">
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
                            ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-50"
                            : "border-white/10 bg-black/40 text-slate-400"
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

          <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none">
            <div className="pointer-events-auto mx-auto max-w-3xl px-3 pb-4 pt-10 bg-gradient-to-t from-black/95 via-black/65 to-transparent">
              {(!signedIn || guestMode) && (
                <div className="mb-2 flex flex-col sm:flex-row items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-black/75 p-3">
                  <p className="text-sm text-slate-200 text-center sm:text-left">
                    {guestMode
                      ? "Guest session — Sign in to load this account’s voxel characters."
                      : "Sign in to load this account’s voxel characters (not Warlords)."}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (guestMode) logout();
                      window.location.assign(
                        buildForceLoginUrl(preferredLoginReturnUrl(era)),
                      );
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded border border-emerald-600/50 bg-emerald-900/50 font-display text-sm uppercase tracking-wider text-emerald-50"
                  >
                    <LogIn className="w-4 h-4" />{" "}
                    {guestMode ? "Account login" : "Sign in"}
                  </button>
                </div>
              )}
              {selected && (
                <div className="text-center mb-2">
                  <div className="font-display text-base tracking-wider text-emerald-100">
                    {selected.name?.toUpperCase()}
                  </div>
                  <div className="text-[11px] text-slate-400 capitalize">
                    {selected.raceId} · {selected.classId} · Lv {selected.level ?? 1}
                  </div>
                </div>
              )}
              {error && (
                <p className="text-sm text-red-400 text-center mb-2">{error}</p>
              )}
              {/* On-canvas destinations — Z-Brawl buildings first */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                {VOXEL_PLAY_DESTS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    disabled={busy}
                    title={d.hint}
                    onClick={() => void launchVoxelDest(d)}
                    className={
                      "rounded-lg border px-2 py-2.5 text-left transition shadow-lg " +
                      (d.id === "zbrawl_city" || d.id === "zbrawl"
                        ? "border-emerald-400/50 bg-emerald-950/80 hover:bg-emerald-800/50"
                        : "border-white/15 bg-black/70 hover:border-emerald-400/40")
                    }
                  >
                    <div className="font-display text-[11px] uppercase tracking-wider text-emerald-50">
                      {d.label}
                    </div>
                    <div className="text-[9px] text-slate-400 leading-snug mt-0.5 line-clamp-2">
                      {d.hint}
                    </div>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  disabled={busy || !selected}
                  onClick={() => void enterPlay()}
                  className="px-5 py-2 rounded border border-emerald-400/50 bg-emerald-600/30 font-display text-sm uppercase tracking-wider text-emerald-50 disabled:opacity-40"
                >
                  {busy ? "Entering…" : "Enter Mine-Loader"}
                </button>
                <button
                  type="button"
                  onClick={() => onCreateSlot(selectedIndex ?? heroes.length)}
                  className="px-4 py-2 rounded border border-white/15 bg-black/50 font-display text-sm uppercase tracking-wider"
                >
                  + Add slot
                </button>
              </div>
              {armorSets.length > 0 && (
                <p className="mt-2 text-center text-[9px] text-emerald-200/40">
                  Armor packs: {armorSets.map((a) => a.label).join(" · ")}
                </p>
              )}
            </div>
          </div>
        </>
      ) : (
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
                        ? "border-amber-400/60 bg-amber-500/15 text-amber-50"
                        : "border-white/10 bg-black/40 text-slate-400"
                    }`}
                  >
                    {m.shortLabel}
                  </button>
                );
              })}
            </div>

            {!signedIn || guestMode ? (
              <div className="forge-panel p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <p className="text-sm text-slate-300">
                  {guestMode
                    ? "Guest cannot load your account roster — sign in with Grudge ID."
                    : "Sign in to load heroes for this era."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (guestMode) logout();
                    window.location.assign(buildForceLoginUrl(window.location.href));
                  }}
                  className="forge-btn-create px-5 py-2 font-display text-sm uppercase tracking-wider inline-flex items-center gap-2"
                >
                  <LogIn className="w-4 h-4" />{" "}
                  {guestMode ? "Account login" : "Sign in"}
                </button>
              </div>
            ) : null}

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

            <section className="forge-panel p-4 flex flex-col gap-3">
              {selected && (
                <div className="text-center">
                  <div className="font-display text-lg tracking-wider text-amber-100">
                    {selected.name?.toUpperCase()}
                  </div>
                  <div className="text-xs text-slate-400 capitalize">
                    {selected.raceId} · {selected.classId} · Lv{" "}
                    {selected.level ?? 20}
                  </div>
                </div>
              )}
              {error && (
                <p className="text-sm text-red-400 text-center">{error}</p>
              )}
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
                  className="px-5 py-2.5 rounded-md border border-white/15 bg-black/40 font-display text-sm uppercase tracking-wider"
                >
                  + Add slot
                </button>
              </div>
            </section>
          </main>
        </div>
      )}
    </div>
  );
}
