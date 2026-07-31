/**
 * Foundry create — Warlords era on The Grudge airship scene.
 *
 * Product law:
 *   - Free create: 4 heroes per era (no tokens / unlocks / skill-pick gates)
 *   - Skill tree is informational only
 *   - Live preview: race → unarmed kit; race+class → 24-hero prefab starting mesh
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Users, Hand, Ship, Home, Map, Swords, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { warlordsSceneOpenUrl, warlordsForgeEditUrl } from "../lib/eraScenePattern";
import { ClassPicker } from "../components/selector/ClassPicker";
import { SkillTree } from "../components/selector/SkillTree";
import { AttributeAllocator } from "../components/selector/AttributeAllocator";
import { DerivedStatsPanel } from "../components/selector/DerivedStatsPanel";
import { useGrudgeStore, makeGrudgeId } from "../hooks/useGrudgeStore";
import { useCharacterStore } from "../hooks/useCharacterStore";
import { useSaveCharacter } from "../hooks/useSaveCharacter";
import {
  GRUDGE_RACES,
  getClass,
  repoRaceIdFor,
  type ClassId,
  type GrudgeRaceId,
} from "../types/grudgeClasses";
import { RACES } from "../types/races";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import { WarlordsAirshipCinema } from "../components/airship/WarlordsAirshipCinema";
import { CabinCreateBackdrop } from "../components/airship/CabinCreateBackdrop";
import {
  prefabForRaceClass,
  type FoundryCrewHero,
} from "../components/airship/foundryCrewLoader";
import { prefabVisual } from "@workspace/game-content";
import { ensureTutorialReturnTo } from "../lib/returnTo";
import { launchBuildToGame, setFoundryPlayDestination } from "../lib/launchToGame";
import type { WarlordsPlayDest } from "../lib/studioLinks";
import { isAuthenticated, buildLoginUrl, ensureFleetSession } from "../lib/fleetAuth";
import { persistEra, ERA_META, ERA_SLOT_COUNT } from "../lib/gameEras";

/** Captain's quarters create when opened from airship deck / empty slot. */
function isCabinCreateMode(): boolean {
  if (typeof window === "undefined") return false;
  const q = new URLSearchParams(window.location.search);
  return (
    q.get("cabin") === "1" ||
    q.get("from") === "captain_quarters" ||
    q.get("from") === "captain" ||
    q.get("scene") === "cabin"
  );
}

const ENTER_DESTS: { id: WarlordsPlayDest; label: string; icon: React.ReactNode }[] = [
  { id: "airship", label: "Airship", icon: <Ship className="w-3.5 h-3.5" /> },
  { id: "home_island", label: "Home Island", icon: <Home className="w-3.5 h-3.5" /> },
  { id: "zone", label: "Open Zone", icon: <Map className="w-3.5 h-3.5" /> },
  { id: "lobby", label: "Pirate Lobby", icon: <Swords className="w-3.5 h-3.5" /> },
  { id: "tutorial", label: "Tutorial (optional)", icon: <Ship className="w-3.5 h-3.5" /> },
  { id: "world", label: "World", icon: <Map className="w-3.5 h-3.5" /> },
];

export function SelectorPage() {
  const [, navigate] = useLocation();
  const {
    raceId,
    classId,
    harvestMode,
    attributePoints,
    grudgeId,
    heroName,
    setRace,
    setClass,
    setHarvestMode,
    setAttributePoints,
    resetAttributePoints,
    stampGrudgeId,
    setHeroName,
  } = useGrudgeStore();
  const setSelectedRace = useCharacterStore((s) => s.setSelectedRace);
  const setPendingPreset = useCharacterStore((s) => s.setPendingPreset);
  const setPendingPrefabVisual = useCharacterStore((s) => s.setPendingPrefabVisual);
  const { save, saving, error: saveError } = useSaveCharacter();
  const [playDest, setPlayDest] = useState<WarlordsPlayDest>("airship");
  /** Cabin create: open attributes by default so stats adds are visible */
  const [showBuild, setShowBuild] = useState(() => isCabinCreateMode());
  const [imgBroken, setImgBroken] = useState(false);
  const [eraGateError, setEraGateError] = useState<string | null>(null);
  const [navOpen, setNavOpen] = useState(false);
  const [cabinMode] = useState(() => isCabinCreateMode());
  const error = eraGateError || saveError;

  useEffect(() => {
    ensureTutorialReturnTo();
    persistEra("warlords");
    if (!classId) setHarvestMode(true);
    void ensureFleetSession();
    // Slot from captain quarters URL
    if (typeof window !== "undefined") {
      const slot = new URLSearchParams(window.location.search).get("slot");
      if (slot != null) {
        try {
          sessionStorage.setItem("warlords_create_slot", slot);
        } catch {
          /* */
        }
      }
    }
  }, [classId, setHarvestMode]);

  useEffect(() => {
    setImgBroken(false);
  }, [raceId]);

  const race = raceId ? GRUDGE_RACES.find((r) => r.id === raceId) ?? null : null;
  const cls = !harvestMode && classId ? getClass(classId) ?? null : null;
  const nameOk = heroName.trim().length >= 2;
  // Free create: race + (class OR harvest) + name — no skill picks, no tokens
  const ready = !!race && (!!cls || harvestMode) && nameOk;

  const prefab = useMemo(
    () => (!harvestMode && raceId && classId ? prefabForRaceClass(raceId, classId) : null),
    [harvestMode, raceId, classId],
  );

  // Live deck preview: empty until race; unarmed on race; class prefab when class chosen
  const previewSlots = useMemo((): (FoundryCrewHero | null)[] => {
    if (!raceId) return [null, null, null, null];
    const preview: FoundryCrewHero = {
      id: `preview-${raceId}-${harvestMode ? "unarmed" : classId ?? "none"}`,
      name: heroName.trim().length >= 2 ? heroName.trim() : race?.name ?? "Warlord",
      raceId,
      classId: harvestMode ? undefined : classId ?? undefined,
      prefabId: prefab?.id ?? null,
      unarmed: harvestMode || !classId,
      level: 20,
    };
    return [preview, null, null, null];
  }, [raceId, classId, harvestMode, heroName, race?.name, prefab?.id]);

  const saveAndEnterPlay = async () => {
    if (!race || !nameOk) return;
    setEraGateError(null);
    persistEra("warlords");
    if (!ERA_META.warlords.foundryCreate) {
      setEraGateError("Foundry mesh kit is Warlords/grudge6 only.");
      return;
    }
    const repoRace = RACES.find((r) => r.id === repoRaceIdFor(race.id));
    if (repoRace) setSelectedRace(repoRace);

    if (harvestMode || playDest === "tutorial") {
      setHarvestMode(true);
      setPendingPreset("unarmed");
      setPendingPrefabVisual(null);
      const t = Date.now().toString(36).toUpperCase().slice(-5);
      const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
      stampGrudgeId(`GRDG-${race.id.slice(0, 3).toUpperCase()}HRV-${t}${rand}`);
    } else if (cls) {
      stampGrudgeId(makeGrudgeId(race.id as GrudgeRaceId, cls.id));
      setPendingPreset(cls.presetId);
      if (prefab) {
        try {
          const vis = prefabVisual(prefab);
          setPendingPrefabVisual({
            visibleMeshes: vis.visibleMeshes,
            animPack: vis.animPack,
            skinTint: vis.skinTint,
          });
        } catch {
          setPendingPrefabVisual(null);
        }
      }
    }

    setFoundryPlayDestination(playDest, { sector: "haven_shore" });

    const id = await save();
    if (id) return;

    launchBuildToGame(playDest === "tutorial" ? "tutorial" : "world");
  };

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden text-slate-100 bg-[#0a0604]">
      {/* Cabin interior for captain-quarters create; deck cinema otherwise */}
      {cabinMode ? (
        <CabinCreateBackdrop className="z-0" />
      ) : (
        <WarlordsAirshipCinema
          slots={previewSlots}
          selectedIndex={raceId ? 0 : null}
          onSelectSlot={() => {}}
          onCreateSlot={() => {}}
          minimalChrome
          showSlotCircles={false}
          showEditButton={false}
          showCombatHud={false}
          showBottomActions={false}
          className="z-0"
        />
      )}

      <div className="absolute inset-0 z-10 flex flex-col pointer-events-none">
        {/* Top bar */}
        <header className="pointer-events-auto border-b border-amber-500/20 bg-gradient-to-b from-black/90 via-black/55 to-transparent">
          <div className="max-w-7xl mx-auto flex items-center justify-between px-3 sm:px-4 py-2.5 gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setNavOpen((v) => !v)}
                className="text-[10px] font-display uppercase tracking-wider px-2 py-1 rounded border border-amber-500/30 bg-black/55 text-amber-100/90"
              >
                Menu
              </button>
              <div className="flex flex-col leading-none min-w-0">
                <span className="font-display font-extrabold text-amber-100 tracking-[0.28em] text-base sm:text-lg drop-shadow-[0_0_12px_rgba(246,201,69,0.4)]">
                  {cabinMode ? "CAPTAIN'S QUARTERS" : "FOUNDRY"}
                </span>
                <span className="text-[9px] uppercase tracking-[0.35em] text-amber-200/50 mt-0.5 truncate">
                  {cabinMode
                    ? "Race · class · name · stats · save UUID + cNFT"
                    : `Free create · ${ERA_SLOT_COUNT}/era · Warlords`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
              {!isAuthenticated() && (
                <a
                  href={buildLoginUrl(
                    typeof window !== "undefined" ? window.location.href : "/foundry",
                  )}
                  className="text-[11px] font-display uppercase tracking-wider text-sky-300/90 hover:text-sky-200 px-3 py-1.5 rounded border border-sky-500/30 bg-black/40"
                >
                  Sign in
                </a>
              )}
              <a
                href={warlordsSceneOpenUrl()}
                className="flex items-center gap-1 text-[11px] font-display uppercase tracking-wider text-emerald-200/90 hover:text-emerald-100 px-3 py-1.5 rounded border border-emerald-500/30 bg-black/45"
                title="Open The Grudge as a pure scene"
              >
                <Ship className="w-3.5 h-3.5" /> Open scene
              </a>
              <a
                href={warlordsForgeEditUrl()}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-[11px] font-display uppercase tracking-wider text-violet-200/90 hover:text-violet-100 px-3 py-1.5 rounded border border-violet-500/30 bg-black/45"
                title="Edit The Grudge in forge.grudge-studio.com — interactive editor & deploy"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Edit in Forge
              </a>
              <button
                type="button"
                onClick={() => navigate("/?era=warlords")}
                className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-300 hover:text-amber-200 transition px-3 py-1.5 rounded border border-amber-500/25 bg-black/45"
              >
                <Users className="w-3.5 h-3.5" /> My heroes
              </button>
            </div>
          </div>
          {navOpen && (
            <div className="pointer-events-auto mx-3 mb-2 rounded-lg border border-amber-800/40 bg-black/90 p-2 max-w-md">
              <StudioWorkspaceNav />
            </div>
          )}
        </header>

        <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-5 py-3 grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-4 items-stretch pb-4 overflow-y-auto pointer-events-none">
          {/* LEFT — Race / class */}
          <aside className="lg:col-span-3 order-2 lg:order-1 pointer-events-auto">
            <div className="rounded-xl border border-amber-700/35 bg-black/75 backdrop-blur-md h-full p-3 sm:p-4 shadow-[0_8px_40px_rgba(0,0,0,0.55)]">
              <h2 className="font-display text-center text-xs sm:text-sm tracking-[0.2em] text-amber-100/90 mb-3 uppercase">
                Select Race
              </h2>
              <div className="grid grid-cols-3 sm:grid-cols-2 gap-3 place-items-center">
                {GRUDGE_RACES.map((r) => (
                  <RaceOrb
                    key={r.id}
                    id={r.id}
                    name={r.name}
                    img={r.img}
                    active={raceId === r.id}
                    onSelect={(id) => setRace(id)}
                  />
                ))}
              </div>

              <div className="mt-5 pt-3 border-t border-amber-500/15">
                <h3 className="font-display text-center text-[11px] tracking-[0.18em] text-amber-100/70 mb-2 uppercase">
                  Class / Loadout
                </h3>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setHarvestMode(true)}
                    className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-left text-xs transition ${
                      harvestMode
                        ? "border-lime-400/50 bg-lime-500/15 text-lime-100"
                        : "border-slate-600/40 text-slate-400 hover:border-amber-500/30"
                    }`}
                  >
                    <Hand className="w-4 h-4 shrink-0" />
                    <span>
                      <span className="font-display block">Unarmed / Harvest</span>
                      <span className="text-[10px] opacity-70">Race kit · no weapons</span>
                    </span>
                  </button>
                  <ClassPicker
                    selected={classId}
                    onSelect={(id: ClassId) => setClass(id)}
                    harvestSelected={false}
                    onSelectHarvest={() => setHarvestMode(true)}
                    compact
                  />
                </div>
                {prefab && (
                  <p className="mt-2 text-center text-[10px] text-amber-200/60 font-display tracking-wide">
                    Kit: {prefab.name}
                  </p>
                )}
              </div>
            </div>
          </aside>

          {/* CENTER — name + create (scene is the stage) */}
          <section className="lg:col-span-5 order-1 lg:order-2 flex flex-col items-center justify-end min-h-[280px] pointer-events-none">
            <div className="w-full max-w-md pointer-events-auto rounded-xl border border-amber-600/30 bg-black/70 backdrop-blur-md p-4 shadow-[0_8px_40px_rgba(0,0,0,0.5)]">
              {race && (
                <div className="flex items-center gap-3 mb-3 justify-center">
                  {!imgBroken ? (
                    <img
                      src={race.img}
                      alt={race.name}
                      onError={() => setImgBroken(true)}
                      className="w-14 h-14 rounded-full object-cover border border-amber-500/40"
                    />
                  ) : (
                    <span className="w-14 h-14 rounded-full border border-amber-500/40 flex items-center justify-center font-display text-xl text-amber-400/50">
                      {race.name[0]}
                    </span>
                  )}
                  <div>
                    <div className="font-display text-amber-100 tracking-wider">{race.name}</div>
                    <div className="text-[10px] text-slate-400 uppercase tracking-wider">
                      {harvestMode
                        ? "Unarmed preview"
                        : prefab
                          ? prefab.title
                          : cls?.name ?? "Pick loadout"}
                    </div>
                  </div>
                </div>
              )}

              <label className="block text-center">
                <span className="font-display text-[10px] uppercase tracking-[0.35em] text-amber-200/60">
                  Warlord name
                </span>
                <input
                  type="text"
                  value={heroName}
                  onChange={(e) => setHeroName(e.target.value)}
                  placeholder="Enter name"
                  maxLength={24}
                  className="mt-1.5 w-full text-center font-display text-lg tracking-wide bg-black/60 border border-amber-700/40 rounded px-3 py-2 text-amber-50 placeholder:text-slate-600 focus:outline-none focus:border-amber-400/60 focus:ring-1 focus:ring-amber-500/30"
                />
              </label>

              <div className="flex gap-2 justify-center mt-3">
                <button
                  type="button"
                  disabled={!ready || saving}
                  onClick={() => void saveAndEnterPlay()}
                  className="min-w-[120px] px-6 py-2.5 font-display font-bold text-sm tracking-widest uppercase rounded-md bg-gradient-to-b from-amber-600 to-amber-900 text-amber-50 border border-amber-400/40 shadow-[0_0_24px_rgba(246,201,69,0.28)] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  {saving
                    ? "Saving…"
                    : cabinMode
                      ? "Create · cNFT · board"
                      : "Create & board"}
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/?era=warlords")}
                  className="min-w-[100px] px-5 py-2.5 font-display text-sm tracking-widest uppercase rounded-md border border-white/15 bg-black/50 text-slate-200"
                >
                  {cabinMode ? "Back to deck" : "Cancel"}
                </button>
              </div>

              {error && (
                <p className="text-center text-sm text-red-400 font-display mt-2">{error}</p>
              )}

              <p className="text-center text-[10px] text-emerald-200/55 mt-2 font-display tracking-wide">
                {cabinMode
                  ? "Warlords · Railway UUID · account roster · cNFT mint · L20"
                  : `Free · up to ${ERA_SLOT_COUNT} heroes per era · no unlocks`}
              </p>
              {cabinMode && (
                <p className="text-center text-[9px] text-amber-100/45 mt-1 font-display tracking-wide">
                  Sign in required to save. Stats panel → allocate attributes, then create.
                </p>
              )}

              <div className="flex flex-wrap justify-center gap-1.5 pt-3">
                {ENTER_DESTS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setPlayDest(d.id)}
                    className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-display uppercase tracking-wider border transition ${
                      playDest === d.id
                        ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-100"
                        : "border-slate-600/40 text-slate-500 hover:text-amber-100"
                    }`}
                  >
                    {d.icon}
                    {d.label}
                  </button>
                ))}
              </div>
              <p className="text-center text-[9px] text-white/35 mt-2 font-display tracking-wide">
                Deck preview updates as you pick race → unarmed, then class → prefab kit
              </p>
            </div>
          </section>

          {/* RIGHT — lore */}
          <aside className="lg:col-span-4 order-3 pointer-events-auto">
            <div className="rounded-xl border border-amber-700/35 bg-black/75 backdrop-blur-md h-full p-4 sm:p-5 flex flex-col shadow-[0_8px_40px_rgba(0,0,0,0.55)]">
              {race ? (
                <>
                  <h2 className="font-display text-xl sm:text-2xl tracking-[0.2em] text-center text-amber-100 drop-shadow-[0_0_16px_rgba(246,201,69,0.35)] mb-3">
                    {race.name.toUpperCase()}
                  </h2>
                  <p className="text-center text-[12px] sm:text-sm leading-relaxed text-amber-100/75 font-display tracking-wide mb-4">
                    {race.lore || race.blurb}
                  </p>
                  <div className="h-px bg-gradient-to-r from-transparent via-amber-600/40 to-transparent mb-3" />
                  <ul className="space-y-2 flex-1">
                    {(race.bonuses || [race.blurb]).map((b) => (
                      <li
                        key={b}
                        className="text-center font-display text-xs sm:text-sm tracking-wider text-amber-200/85"
                      >
                        · {b}
                      </li>
                    ))}
                  </ul>
                  {(cls || harvestMode) && (
                    <div className="mt-3 pt-3 border-t border-amber-500/15 text-center">
                      <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">
                        Starting kit
                      </div>
                      <div className="font-display text-amber-100">
                        {harvestMode
                          ? "Unarmed / Harvest"
                          : prefab
                            ? prefab.name
                            : cls?.name}
                      </div>
                      {cls && (
                        <div className="text-[11px] text-slate-400 mt-1">{cls.role}</div>
                      )}
                      {prefab && (
                        <div className="text-[10px] text-slate-500 mt-1 line-clamp-2">
                          {prefab.lore}
                        </div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
                  <p className="font-display text-amber-200/80 text-lg tracking-[0.25em] mb-3">
                    BOARD CREW
                  </p>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Pick a race to board unarmed. Choose a class to load the grudge6 starting
                    prefab kit on The Grudge deck.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </main>

        {cls && (
          <div className="pointer-events-auto border-t border-amber-900/40 bg-black/80 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setShowBuild((v) => !v)}
              className="w-full max-w-7xl mx-auto px-5 py-2.5 flex items-center justify-between text-left"
            >
              <span className="font-display text-xs uppercase tracking-wider text-amber-200/70">
                {cls.name} skill tree (info) & attributes
                <span className="ml-2 font-mono text-[10px] text-sky-300/80">
                  reference only
                </span>
              </span>
              {showBuild ? (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              )}
            </button>
            {showBuild && (
              <div className="max-w-7xl mx-auto px-5 pb-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
                <SkillTree cls={cls} readOnly />
                <div className="flex flex-col gap-4">
                  <div className="rounded-lg border border-amber-700/30 bg-black/70 p-4">
                    <AttributeAllocator
                      points={attributePoints}
                      onChange={setAttributePoints}
                      onReset={resetAttributePoints}
                    />
                  </div>
                  <div className="rounded-lg border border-amber-700/30 bg-black/70 p-4">
                    <DerivedStatsPanel points={attributePoints} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {grudgeId && (
          <div className="pointer-events-none fixed bottom-3 right-3 z-20 font-mono text-[9px] px-2 py-1 rounded bg-black/70 border border-amber-500/20 text-amber-200/60">
            {grudgeId}
          </div>
        )}
      </div>
    </div>
  );
}

function RaceOrb({
  id,
  name,
  img,
  active,
  onSelect,
}: {
  id: GrudgeRaceId;
  name: string;
  img: string;
  active: boolean;
  onSelect: (id: GrudgeRaceId) => void;
}) {
  const [broken, setBroken] = useState(false);
  return (
    <button
      type="button"
      title={name}
      onClick={() => onSelect(id)}
      className={`group relative w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 rounded-full transition-all duration-200 ${
        active
          ? "ring-2 ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.45)] scale-105"
          : "ring-1 ring-amber-700/40 hover:ring-amber-500/60 hover:scale-105"
      }`}
    >
      <div
        className="absolute inset-0 rounded-full overflow-hidden bg-slate-950"
        style={{
          boxShadow: active
            ? "inset 0 0 12px rgba(251,191,36,0.25)"
            : "inset 0 0 8px rgba(0,0,0,0.8)",
        }}
      >
        {broken ? (
          <span className="absolute inset-0 flex items-center justify-center font-display text-lg text-amber-400/50">
            {name[0]}
          </span>
        ) : (
          <img
            src={img}
            alt={name}
            loading="lazy"
            onError={() => setBroken(true)}
            className="w-full h-full object-cover"
          />
        )}
      </div>
      <span
        className={`absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap font-display text-[9px] tracking-wider ${
          active ? "text-amber-200" : "text-slate-500 group-hover:text-slate-300"
        }`}
      >
        {name}
      </span>
    </button>
  );
}
