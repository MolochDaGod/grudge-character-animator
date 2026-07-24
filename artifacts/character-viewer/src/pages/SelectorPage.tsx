/**
 * Foundry create — Undead-style cinematic forge (inspired by classic race select art).
 * Left: circular race/class portraits · Center: pedestal hero · Right: lore panel · Name + Create
 */
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Users, Hand, Ship, Home, Map, Swords, ChevronDown, ChevronUp } from "lucide-react";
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
  requiredPicks,
  madePicks,
  isBuildComplete,
  type ClassId,
  type GrudgeRaceId,
} from "../types/grudgeClasses";
import { RACES } from "../types/races";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import { FoundryLandingBackground } from "../components/FoundryLandingBackground";
import { ensureTutorialReturnTo } from "../lib/returnTo";
import { launchBuildToGame, setFoundryPlayDestination } from "../lib/launchToGame";
import type { WarlordsPlayDest } from "../lib/studioLinks";
import { isAuthenticated, buildLoginUrl, ensureFleetSession } from "../lib/fleetAuth";
import { readStoredEra, ERA_META } from "../lib/gameEras";

const ENTER_DESTS: { id: WarlordsPlayDest; label: string; icon: React.ReactNode }[] = [
  { id: "home_island", label: "Home Island", icon: <Home className="w-3.5 h-3.5" /> },
  { id: "zone", label: "Open Zone", icon: <Map className="w-3.5 h-3.5" /> },
  { id: "lobby", label: "Lobby", icon: <Swords className="w-3.5 h-3.5" /> },
  { id: "tutorial", label: "Tutorial", icon: <Ship className="w-3.5 h-3.5" /> },
];

export function SelectorPage() {
  const [, navigate] = useLocation();
  const {
    raceId,
    classId,
    harvestMode,
    picks,
    attributePoints,
    grudgeId,
    heroName,
    setRace,
    setClass,
    setHarvestMode,
    togglePick,
    picksFor,
    setAttributePoints,
    resetAttributePoints,
    stampGrudgeId,
    setHeroName,
  } = useGrudgeStore();
  const setSelectedRace = useCharacterStore((s) => s.setSelectedRace);
  const setPendingPreset = useCharacterStore((s) => s.setPendingPreset);
  const { save, saving, error: saveError } = useSaveCharacter();
  const [playDest, setPlayDest] = useState<WarlordsPlayDest>("home_island");
  const [showBuild, setShowBuild] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);
  const [eraGateError, setEraGateError] = useState<string | null>(null);
  const error = eraGateError || saveError;

  useEffect(() => {
    ensureTutorialReturnTo();
    if (!classId) setHarvestMode(true);
    void ensureFleetSession();
  }, [classId, setHarvestMode]);

  useEffect(() => {
    setImgBroken(false);
  }, [raceId]);

  const race = raceId ? GRUDGE_RACES.find((r) => r.id === raceId) ?? null : null;
  const cls = !harvestMode && classId ? getClass(classId) ?? null : null;
  const classPicks = cls ? picksFor(cls.id) : {};
  const made = cls ? madePicks(cls, classPicks) : 0;
  const need = cls ? requiredPicks(cls) : 0;
  const buildComplete = cls ? isBuildComplete(cls, classPicks) : false;
  const nameOk = heroName.trim().length >= 2;
  const ready = !!race && (!!cls || harvestMode) && nameOk;

  const saveAndEnterPlay = async () => {
    if (!race || !nameOk) return;
    setEraGateError(null);
    // Foundry mesh create is Warlords grudge6 only
    const era = readStoredEra();
    if (!ERA_META[era].foundryCreate) {
      setEraGateError(
        era === "armada"
          ? "Armada has no character roster in production."
          : `${ERA_META[era].shortLabel} does not use Foundry grudge6 create (pipeline=${ERA_META[era].pipeline}). Switch era to Warlords.`,
      );
      return;
    }
    const repoRace = RACES.find((r) => r.id === repoRaceIdFor(race.id));
    if (repoRace) setSelectedRace(repoRace);

    if (harvestMode || playDest === "tutorial") {
      setHarvestMode(true);
      setPendingPreset("unarmed");
      const t = Date.now().toString(36).toUpperCase().slice(-5);
      const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
      stampGrudgeId(`GRDG-${race.id.slice(0, 3).toUpperCase()}HRV-${t}${rand}`);
    } else if (cls) {
      stampGrudgeId(makeGrudgeId(race.id as GrudgeRaceId, cls.id));
      setPendingPreset(cls.presetId);
    }

    setFoundryPlayDestination(playDest, { sector: "haven_shore" });

    const id = await save();
    if (id) return;

    launchBuildToGame(playDest === "tutorial" ? "tutorial" : "world");
  };

  return (
    <div className="min-h-screen w-full text-slate-100 flex flex-col relative overflow-hidden">
      {/* Same Warlords landing CDN art as client.grudge-studio.com/landing */}
      <FoundryLandingBackground variant="foundry" dark={0.78} />

      <div className="relative z-10 flex flex-col min-h-screen">
        <StudioWorkspaceNav />
        <header className="border-b border-amber-500/20 bg-black/55 backdrop-blur-sm">
          <div className="max-w-7xl mx-auto flex items-center justify-between px-4 py-2.5 gap-3">
            <div className="flex flex-col leading-none min-w-0">
              <span className="font-display font-extrabold text-amber-100 tracking-[0.28em] text-lg sm:text-xl drop-shadow-[0_0_12px_rgba(246,201,69,0.4)]">
                GRUDGE WARLORDS
              </span>
              <span className="text-[10px] uppercase tracking-[0.4em] text-amber-200/50 mt-0.5">
                Character Foundry · Forge your warlord
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!isAuthenticated() && (
                <a
                  href={buildLoginUrl(typeof window !== "undefined" ? window.location.href : "/foundry")}
                  className="text-[11px] font-display uppercase tracking-wider text-sky-300/90 hover:text-sky-200 px-3 py-1.5 rounded border border-sky-500/30 bg-black/40"
                >
                  Sign in
                </a>
              )}
              <button
                type="button"
                onClick={() => navigate("/")}
                className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition px-3 py-1.5 rounded border border-amber-500/20 bg-black/40"
              >
                <Users className="w-3.5 h-3.5" /> My heroes
              </button>
            </div>
          </div>
        </header>

        {/* ── Undead-style three-panel forge ───────────────────────── */}
        <main className="flex-1 max-w-7xl mx-auto w-full px-3 sm:px-5 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch pb-36">
          {/* LEFT — Select your race (circular portraits) */}
          <aside className="lg:col-span-3 order-2 lg:order-1">
            <div className="forge-panel h-full p-4 sm:p-5">
              <h2 className="font-display text-center text-sm sm:text-base tracking-[0.2em] text-amber-100/90 mb-4 uppercase">
                Select Your Race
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

              <div className="mt-6 pt-4 border-t border-amber-500/15">
                <h3 className="font-display text-center text-[11px] tracking-[0.18em] text-amber-100/70 mb-3 uppercase">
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
                      <span className="text-[10px] opacity-70">Start gathering live</span>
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
              </div>
            </div>
          </aside>

          {/* CENTER — Pedestal + name + create */}
          <section className="lg:col-span-5 order-1 lg:order-2 flex flex-col items-center justify-center min-h-[420px]">
            <div className="relative w-full max-w-md flex flex-col items-center">
              {/* Stone pedestal ring */}
              <div className="relative w-56 h-56 sm:w-72 sm:h-72 mb-2">
                <div
                  className="absolute inset-0 rounded-full"
                  style={{
                    background:
                      "radial-gradient(circle at 50% 40%, rgba(60,40,30,0.9), rgba(20,10,8,0.95))",
                    boxShadow:
                      "0 0 0 3px rgba(120,80,40,0.5), 0 0 40px rgba(200,40,20,0.25), inset 0 0 40px rgba(0,0,0,0.6)",
                  }}
                />
                <div className="absolute inset-[12%] rounded-full border border-amber-600/30" />
                <div className="absolute inset-0 flex items-center justify-center">
                  {race && !imgBroken ? (
                    <img
                      src={race.img}
                      alt={race.name}
                      onError={() => setImgBroken(true)}
                      className="w-[70%] h-[70%] object-contain drop-shadow-[0_8px_24px_rgba(0,0,0,0.8)] scale-110"
                    />
                  ) : (
                    <span className="font-display text-5xl text-amber-500/30">
                      {race?.name?.[0] ?? "?"}
                    </span>
                  )}
                </div>
                {/* Glow under feet */}
                <div
                  className="absolute bottom-[8%] left-1/2 -translate-x-1/2 w-2/3 h-3 rounded-full blur-md"
                  style={{ background: "rgba(220,80,30,0.45)" }}
                />
              </div>

              <div className="w-full max-w-xs space-y-3 mt-2">
                <label className="block text-center">
                  <span className="font-display text-[10px] uppercase tracking-[0.35em] text-amber-200/60">
                    Enter Name
                  </span>
                  <input
                    type="text"
                    value={heroName}
                    onChange={(e) => setHeroName(e.target.value)}
                    placeholder="Warlord name"
                    maxLength={24}
                    className="mt-1.5 w-full text-center font-display text-lg tracking-wide bg-black/60 border border-amber-700/40 rounded px-3 py-2 text-amber-50 placeholder:text-slate-600 focus:outline-none focus:border-amber-400/60 focus:ring-1 focus:ring-amber-500/30"
                  />
                </label>

                <div className="flex gap-2 justify-center">
                  <button
                    type="button"
                    disabled={!ready || saving}
                    onClick={() => void saveAndEnterPlay()}
                    className="forge-btn-create min-w-[120px] px-6 py-2.5 font-display font-bold text-sm tracking-widest uppercase disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    {saving ? "Forging…" : "Create"}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate("/")}
                    className="forge-btn-cancel min-w-[100px] px-5 py-2.5 font-display text-sm tracking-widest uppercase"
                  >
                    Cancel
                  </button>
                </div>

                {error && (
                  <p className="text-center text-sm text-red-400 font-display">{error}</p>
                )}

                <div className="flex flex-wrap justify-center gap-1.5 pt-1">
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
              </div>
            </div>
          </section>

          {/* RIGHT — Race lore panel */}
          <aside className="lg:col-span-4 order-3">
            <div className="forge-panel h-full p-5 sm:p-6 flex flex-col">
              {race ? (
                <>
                  <h2 className="font-display text-2xl sm:text-3xl tracking-[0.2em] text-center text-red-300 drop-shadow-[0_0_16px_rgba(220,40,40,0.55)] mb-4">
                    {race.name.toUpperCase()}
                  </h2>
                  <p className="text-center text-[12px] sm:text-sm leading-relaxed text-amber-100/75 font-display tracking-wide mb-5">
                    {race.lore || race.blurb}
                  </p>
                  <div className="h-px bg-gradient-to-r from-transparent via-amber-600/40 to-transparent mb-4" />
                  <ul className="space-y-2 flex-1">
                    {(race.bonuses || [race.blurb]).map((b) => (
                      <li
                        key={b}
                        className="text-center font-display text-xs sm:text-sm tracking-wider text-amber-200/85"
                      >
                        - {b}
                      </li>
                    ))}
                  </ul>
                  {(cls || harvestMode) && (
                    <div className="mt-4 pt-4 border-t border-amber-500/15 text-center">
                      <div className="text-[10px] uppercase tracking-widest text-slate-500 mb-1">
                        Loadout
                      </div>
                      <div className="font-display text-amber-100">
                        {harvestMode ? "Unarmed / Harvest" : cls?.name}
                      </div>
                      {cls && (
                        <div className="text-[11px] text-slate-400 mt-1">{cls.role}</div>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
                  <p className="font-display text-red-300/80 text-xl tracking-[0.25em] mb-3">
                    CHOOSE
                  </p>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    Select a race from the left. Your warlord will stand on the forge pedestal —
                    name them, pick a class, and create.
                  </p>
                </div>
              )}
            </div>
          </aside>
        </main>

        {/* Optional skill build drawer */}
        {cls && (
          <div className="relative z-10 border-t border-red-900/40 bg-black/70 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setShowBuild((v) => !v)}
              className="w-full max-w-7xl mx-auto px-5 py-2.5 flex items-center justify-between text-left"
            >
              <span className="font-display text-xs uppercase tracking-wider text-amber-200/70">
                {cls.name} skill tree & attributes
                <span
                  className={`ml-2 font-mono text-[10px] ${
                    buildComplete ? "text-emerald-400" : "text-amber-400"
                  }`}
                >
                  {made}/{need}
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
                <SkillTree
                  cls={cls}
                  picks={classPicks}
                  onToggle={(lvl: number, name: string, max: number) =>
                    togglePick(cls.id, lvl, name, max)
                  }
                />
                <div className="flex flex-col gap-4">
                  <div className="forge-panel p-4">
                    <AttributeAllocator
                      points={attributePoints}
                      onChange={setAttributePoints}
                      onReset={resetAttributePoints}
                    />
                  </div>
                  <div className="forge-panel p-4">
                    <DerivedStatsPanel points={attributePoints} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {grudgeId && (
          <div className="fixed bottom-3 right-3 z-20 font-mono text-[9px] px-2 py-1 rounded bg-black/70 border border-amber-500/20 text-amber-200/60">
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
