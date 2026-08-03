/**
 * Foundry create — stepped like GrudgeBuilder character creator.
 *
 *   Step 1  Race     — race cards + right lore/bonuses
 *   Step 2  Class    — class cards + skill catalog (center) + right attrs/skills
 *   Step 3  Name     — name, destination, create (L1, no attr/skill picks)
 *
 * Skills & attributes are VIEW ONLY. Never leave the right panel empty once
 * race/class are chosen.
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import {
  Users,
  Hand,
  Ship,
  Home,
  Map,
  Swords,
  ChevronLeft,
  ChevronRight,
  Check,
} from "lucide-react";
import { ClassSkillsPreview } from "../components/selector/ClassSkillsPreview";
import { SkillTree } from "../components/selector/SkillTree";
import { CLASS_ICON, ATTRIBUTE_ICON } from "../components/selector/selectorIcons";
import { useGrudgeStore, makeGrudgeId } from "../hooks/useGrudgeStore";
import { useCharacterStore } from "../hooks/useCharacterStore";
import { useSaveCharacter } from "../hooks/useSaveCharacter";
import { getStartingAttributes } from "../lib/startingAttributes";
import {
  GRUDGE_RACES,
  GRUDGE_CLASSES,
  getClass,
  repoRaceIdFor,
  type ClassId,
  type GrudgeRaceId,
} from "../types/grudgeClasses";
import {
  ATTRIBUTE_NAMES,
  ATTRIBUTE_DEFINITIONS,
} from "../types/grudgeStats";
import { RACES } from "../types/races";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import { WarlordsAirshipCinema } from "../components/airship/WarlordsAirshipCinema";
import { CabinCreateBackdrop } from "../components/airship/CabinCreateBackdrop";
import {
  prefabForRaceClass,
  type FoundryCrewHero,
} from "../components/airship/foundryCrewLoader";
import { prefabVisual } from "@workspace/game-content";
import { ensureTutorialReturnTo, redirectAfterCharacterSave } from "../lib/returnTo";
import {
  enterWarlordsWithCharacter,
  launchBuildToGame,
  setFoundryPlayDestination,
} from "../lib/launchToGame";
import type { WarlordsPlayDest } from "../lib/studioLinks";
import { isAuthenticated, buildLoginUrl, ensureFleetSession } from "../lib/fleetAuth";
import { persistEra, ERA_META, ERA_SLOT_COUNT } from "../lib/gameEras";

type CreateStep = 1 | 2 | 3;

const STEP_TITLES = ["Select Race", "Select Class", "Name & Create"] as const;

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
  { id: "tutorial", label: "Tutorial", icon: <Ship className="w-3.5 h-3.5" /> },
  { id: "world", label: "World", icon: <Map className="w-3.5 h-3.5" /> },
];

export function SelectorPage() {
  const [, navigate] = useLocation();
  const {
    raceId,
    classId,
    harvestMode,
    grudgeId,
    heroName,
    setRace,
    setClass,
    setHarvestMode,
    setAttributePoints,
    stampGrudgeId,
    setHeroName,
  } = useGrudgeStore();
  const setSelectedRace = useCharacterStore((s) => s.setSelectedRace);
  const setPendingPreset = useCharacterStore((s) => s.setPendingPreset);
  const setPendingPrefabVisual = useCharacterStore((s) => s.setPendingPrefabVisual);
  const { save, saving, error: saveError } = useSaveCharacter();

  const [step, setStep] = useState<CreateStep>(() => {
    // Resume wizard where store already has picks
    if (raceId && (classId || harvestMode)) return 3;
    if (raceId) return 2;
    return 1;
  });
  // Default tutorial for first create UX; airship bridge still works (Warlords
  // redirects airship → tutorial until account tutorial flag is set).
  const [playDest, setPlayDest] = useState<WarlordsPlayDest>("tutorial");
  const [eraGateError, setEraGateError] = useState<string | null>(null);
  const [cabinMode] = useState(() => isCabinCreateMode());
  const error = eraGateError || saveError;

  useEffect(() => {
    ensureTutorialReturnTo();
    persistEra("warlords");
    void ensureFleetSession();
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
  }, []);

  const race = raceId ? GRUDGE_RACES.find((r) => r.id === raceId) ?? null : null;
  const cls = !harvestMode && classId ? getClass(classId) ?? null : null;
  const nameOk = heroName.trim().length >= 2;
  const ready = !!race && (!!cls || harvestMode) && nameOk;

  const prefab = useMemo(
    () => (!harvestMode && raceId && classId ? prefabForRaceClass(raceId, classId) : null),
    [harvestMode, raceId, classId],
  );

  const previewSlots = useMemo((): (FoundryCrewHero | null)[] => {
    if (!raceId) return [null, null, null, null];
    const preview: FoundryCrewHero = {
      id: `preview-${raceId}-${harvestMode ? "unarmed" : classId ?? "none"}`,
      name: heroName.trim().length >= 2 ? heroName.trim() : race?.name ?? "Warlord",
      raceId,
      classId: harvestMode ? undefined : classId ?? undefined,
      prefabId: prefab?.id ?? null,
      unarmed: harvestMode || !classId,
      level: 1,
    };
    return [preview, null, null, null];
  }, [raceId, classId, harvestMode, heroName, race?.name, prefab?.id]);

  const canNext = (s: CreateStep): boolean => {
    if (s === 1) return !!raceId;
    if (s === 2) return !!classId || harvestMode;
    return ready;
  };

  const goNext = () => {
    if (step === 1 && raceId) setStep(2);
    else if (step === 2 && (classId || harvestMode)) setStep(3);
  };

  const goBack = () => {
    if (step === 3) setStep(2);
    else if (step === 2) setStep(1);
    else navigate("/?era=warlords");
  };

  const pickRace = (id: GrudgeRaceId) => {
    setRace(id);
  };

  const pickClass = (id: ClassId) => {
    setClass(id); // also clears harvestMode
  };

  const pickHarvest = () => {
    setHarvestMode(true);
  };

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

    // L1 new hero — canonical race + class baseStats (gameData SSOT), no skill picks
    setAttributePoints(
      getStartingAttributes({
        raceId: race.id,
        classId: harvestMode ? null : cls?.id,
        harvestMode,
      }),
    );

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

    // Always hand off to Warlords play client — never stay on /foundry
    setFoundryPlayDestination(playDest, { sector: "haven_shore" });
    ensureTutorialReturnTo();

    const id = await save();
    if (id) {
      // save() already calls redirectAfterCharacterSave; force play host as belt-and-suspenders
      // so a poisoned returnTo cannot leave the player on character.*/foundry.
      enterWarlordsWithCharacter(id, playDest, { sector: "haven_shore" });
      return;
    }

    // Create failed / offline — still try play handoff without Railway id only for local dev
    if (import.meta.env.DEV) {
      launchBuildToGame(playDest === "tutorial" ? "tutorial" : "world");
    }
  };

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden text-slate-100 bg-[#05060c]">
      {cabinMode ? (
        <CabinCreateBackdrop className="z-0" />
      ) : (
        <WarlordsAirshipCinema
          slots={previewSlots}
          selectedIndex={raceId ? 0 : null}
          onSelectSlot={() => {}}
          onCreateSlot={() => {}}
          showCameraEditor={false}
          minimalChrome
          showSlotCircles={false}
          showEditButton={false}
          showCombatHud={false}
          showBottomActions={false}
          className="z-0"
        />
      )}
      {/* dim so wizard panels read clearly */}
      <div className="absolute inset-0 z-[1] bg-gradient-to-b from-black/70 via-black/45 to-black/80 pointer-events-none" />

      <div className="absolute inset-0 z-10 flex flex-col">
        {/* Slim top bar — menu lives in the left rail */}
        <header className="shrink-0 border-b border-amber-500/20 bg-black/75 backdrop-blur-md">
          <div className="flex items-center justify-between gap-3 px-3 sm:px-4 py-1.5 sm:py-2">
            <div className="min-w-0">
              <h1 className="font-display font-extrabold text-amber-100 tracking-[0.18em] text-sm sm:text-base truncate">
                CREATE YOUR WARLORD
              </h1>
              <p className="text-[9px] uppercase tracking-[0.28em] text-amber-200/45 mt-0.5 hidden sm:block">
                Race · Class · Name · board free
              </p>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {!isAuthenticated() && (
                <a
                  href={buildLoginUrl(
                    typeof window !== "undefined" ? window.location.href : "/foundry",
                  )}
                  className="text-[10px] font-display uppercase tracking-wider text-sky-300/90 hover:text-sky-200 px-2.5 py-1 rounded border border-sky-500/30 bg-black/40"
                >
                  Sign in
                </a>
              )}
              <button
                type="button"
                onClick={() => navigate("/?era=warlords")}
                className="flex items-center gap-1.5 text-[10px] font-display uppercase tracking-wider text-slate-300 hover:text-amber-200 transition px-2.5 py-1 rounded border border-amber-500/25 bg-black/45"
              >
                <Users className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">My heroes</span>
              </button>
            </div>
          </div>
        </header>

        {/* Body: left Foundry menu + wizard */}
        <div className="flex-1 min-h-0 flex">
          {/* Left workspace rail — replaces header Menu + camera-cut dock space */}
          <aside
            className="shrink-0 w-[13.5rem] sm:w-[15rem] border-r border-amber-500/20 bg-black/80 backdrop-blur-md flex flex-col overflow-hidden"
            aria-label="Foundry workspace"
          >
            <div className="flex-1 min-h-0 overflow-y-auto p-2.5 sm:p-3">
              <div className="rounded-xl border border-amber-500/25 bg-gradient-to-b from-slate-950/90 to-black/80 p-2.5 shadow-[0_8px_28px_rgba(0,0,0,0.55)]">
                <StudioWorkspaceNav vertical />
              </div>
              <p className="mt-3 px-1 text-[9px] leading-relaxed text-slate-500 font-display">
                Create a hero here, then pick a destination to enter Warlords play.
              </p>
            </div>
          </aside>

          {/* Main column: step strip + content */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col">
            {/* Compact step progress */}
            <div className="shrink-0 px-3 sm:px-4 pt-2 pb-2 border-b border-amber-500/10 bg-black/40">
              <div className="flex items-center gap-1.5 sm:gap-2 mb-1.5">
                {STEP_TITLES.map((title, i) => {
                  const n = (i + 1) as CreateStep;
                  const done = step > n;
                  const active = step === n;
                  return (
                    <button
                      key={title}
                      type="button"
                      onClick={() => {
                        if (
                          n < step ||
                          (n === 2 && raceId) ||
                          (n === 3 && raceId && (classId || harvestMode))
                        ) {
                          setStep(n);
                        }
                      }}
                      className={`flex-1 text-center py-1 sm:py-1.5 rounded-md border text-[9px] sm:text-[11px] font-display uppercase tracking-wider transition ${
                        active
                          ? "border-amber-400/60 bg-amber-500/15 text-amber-100"
                          : done
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200/90"
                            : "border-slate-700/50 text-slate-500"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 justify-center">
                        {done ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <span className="opacity-70">{n}.</span>
                        )}
                        <span className="hidden sm:inline">{title}</span>
                        <span className="sm:hidden">
                          {n === 1 ? "Race" : n === 2 ? "Class" : "Name"}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="h-1 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-300"
                  style={{ width: `${(step / 3) * 100}%` }}
                />
              </div>
            </div>

            {/* Body: main + right info */}
            <main className="flex-1 min-h-0 w-full px-2.5 sm:px-4 py-2.5 sm:py-3 grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 overflow-hidden">
          {/* MAIN content (steps) */}
          <section className="lg:col-span-8 min-h-0 flex flex-col overflow-hidden rounded-xl border border-amber-700/35 bg-black/80 backdrop-blur-md shadow-[0_8px_40px_rgba(0,0,0,0.55)]">
            <div className="px-4 py-3 border-b border-amber-500/15 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg sm:text-xl text-amber-100 tracking-wide">
                  {STEP_TITLES[step - 1]}
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {step === 1 && "Every race brings unique strengths. Pick one to begin."}
                  {step === 2 &&
                    `${race?.name ?? "Hero"} — pick a combat path. Skills on the right are for reference.`}
                  {step === 3 && "Name your warlord and board. Level 1 · no skill or attribute spending."}
                </p>
              </div>
              {(race || cls) && (
                <div className="hidden sm:flex items-center gap-2 text-[11px] font-display text-amber-200/70">
                  {race && <span className="px-2 py-1 rounded border border-amber-500/25 bg-amber-500/10">{race.name}</span>}
                  {cls && (
                    <span
                      className="px-2 py-1 rounded border bg-black/40"
                      style={{ borderColor: `${cls.color}66`, color: cls.color }}
                    >
                      {cls.name}
                    </span>
                  )}
                  {harvestMode && step >= 2 && (
                    <span className="px-2 py-1 rounded border border-lime-500/30 bg-lime-500/10 text-lime-200">
                      Unarmed
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4">
              {step === 1 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {GRUDGE_RACES.map((r) => {
                    const active = raceId === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => pickRace(r.id)}
                        className={`group relative rounded-xl overflow-hidden border text-left transition-all min-h-[200px] sm:min-h-[240px] ${
                          active
                            ? "border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.35)] scale-[1.02] z-10"
                            : "border-white/10 hover:border-amber-500/40 opacity-90 hover:opacity-100"
                        }`}
                      >
                        <div className="absolute inset-0 bg-gradient-to-b from-slate-900 to-black" />
                        <img
                          src={r.img}
                          alt={r.name}
                          className={`absolute inset-0 w-full h-full object-cover transition duration-500 ${
                            active ? "scale-105 brightness-110" : "brightness-75 group-hover:brightness-100"
                          }`}
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = "none";
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
                        <div className="absolute bottom-0 inset-x-0 p-3 z-10">
                          <div className="font-display text-lg font-bold text-white">{r.name}</div>
                          <p className="text-[11px] text-slate-300 line-clamp-2 mt-0.5">{r.blurb}</p>
                          {active && (
                            <div className="mt-2 text-[10px] font-display uppercase tracking-wider text-amber-300 flex items-center gap-1">
                              Selected <Check className="w-3 h-3" />
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {step === 2 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {GRUDGE_CLASSES.map((c) => {
                      const active = !harvestMode && classId === c.id;
                      const Icon = CLASS_ICON[c.id];
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => pickClass(c.id)}
                          className={`relative flex items-start gap-3 p-4 rounded-xl border text-left transition-all overflow-hidden ${
                            active
                              ? "border-amber-400/70 bg-amber-500/10 shadow-[0_0_20px_rgba(251,191,36,0.25)]"
                              : "border-white/10 bg-black/30 hover:border-amber-500/40 hover:bg-white/5"
                          }`}
                        >
                          <div
                            className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 border overflow-hidden"
                            style={{
                              borderColor: active ? c.color : "rgba(255,255,255,0.1)",
                              background: `radial-gradient(circle at 40% 30%, ${c.color}44, #0a0f1c)`,
                            }}
                          >
                            {c.hero ? (
                              <img
                                src={c.hero}
                                alt={c.name}
                                className="w-full h-full object-contain"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = "none";
                                }}
                              />
                            ) : (
                              <Icon className="w-7 h-7" style={{ color: c.color }} strokeWidth={1.5} />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-base font-bold text-white" style={{ color: active ? c.color : undefined }}>
                              {c.name}
                            </div>
                            <div className="text-[10px] uppercase tracking-wider text-amber-400/80 mb-1">{c.role}</div>
                            <p className="text-[12px] text-slate-400 leading-relaxed line-clamp-3">{c.desc}</p>
                            <div className="mt-1.5 text-[10px] text-slate-500">
                              {c.tiers.reduce((n, t) => n + t.skills.length, 0)} skills in codex
                            </div>
                          </div>
                          {active && (
                            <Check className="w-5 h-5 text-amber-300 shrink-0" />
                          )}
                        </button>
                      );
                    })}

                    {/* Unarmed / harvest option */}
                    <button
                      type="button"
                      onClick={pickHarvest}
                      className={`relative flex items-start gap-3 p-4 rounded-xl border text-left transition-all sm:col-span-2 ${
                        harvestMode
                          ? "border-lime-400/60 bg-lime-500/10"
                          : "border-white/10 bg-black/30 hover:border-lime-500/40"
                      }`}
                    >
                      <div className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0 border border-lime-500/30 bg-lime-950/40">
                        <Hand className="w-7 h-7 text-lime-300" />
                      </div>
                      <div>
                        <div className="font-display text-base font-bold text-lime-100">Unarmed / Harvest</div>
                        <div className="text-[10px] uppercase tracking-wider text-lime-400/70 mb-1">Race kit · no weapons</div>
                        <p className="text-[12px] text-slate-400">Start without a combat class. Tools only — skills unlock later if you reclass.</p>
                      </div>
                      {harvestMode && <Check className="w-5 h-5 text-lime-300 shrink-0 ml-auto" />}
                    </button>
                  </div>

                  {/* Full skill tree (info) when class chosen */}
                  {cls && (
                    <div className="mt-2 pt-3 border-t border-amber-500/15">
                      <SkillTree cls={cls} readOnly />
                    </div>
                  )}
                </div>
              )}

              {step === 3 && (
                <div className="max-w-lg mx-auto space-y-5 py-2">
                  <div className="flex items-center gap-4 justify-center">
                    {race && (
                      <img
                        src={race.img}
                        alt={race.name}
                        className="w-16 h-16 rounded-full object-cover border-2 border-amber-500/40"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.opacity = "0.3";
                        }}
                      />
                    )}
                    <div className="text-left">
                      <div className="font-display text-amber-100 text-lg tracking-wide">
                        {race?.name}
                        {cls ? ` · ${cls.name}` : harvestMode ? " · Unarmed" : ""}
                      </div>
                      <div className="text-[11px] text-slate-400 uppercase tracking-wider">
                        Level 1 · {prefab?.title ?? "Starting kit"}
                      </div>
                    </div>
                  </div>

                  <label className="block">
                    <span className="font-display text-[10px] uppercase tracking-[0.35em] text-amber-200/60 block text-center mb-1.5">
                      Warlord name
                    </span>
                    <input
                      type="text"
                      value={heroName}
                      onChange={(e) => setHeroName(e.target.value)}
                      placeholder="Enter name…"
                      maxLength={24}
                      autoFocus
                      className="w-full text-center font-display text-xl tracking-wide bg-black/60 border border-amber-700/40 rounded-xl px-4 py-3 text-amber-50 placeholder:text-slate-600 focus:outline-none focus:border-amber-400/60 focus:ring-1 focus:ring-amber-500/30"
                    />
                  </label>

                  <div>
                    <p className="text-center text-[10px] uppercase tracking-wider text-slate-500 mb-2">
                      Enter play at
                    </p>
                    <div className="flex flex-wrap justify-center gap-1.5">
                      {ENTER_DESTS.map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setPlayDest(d.id)}
                          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[10px] font-display uppercase tracking-wider border transition ${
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

                  {error && (
                    <p className="text-center text-sm text-red-400 font-display">{error}</p>
                  )}

                  <p className="text-center text-[11px] text-slate-500 leading-relaxed">
                    Skills & attributes on the right are your starting codex — spent and unlocked in play.
                    Free create · up to {ERA_SLOT_COUNT} heroes per era.
                  </p>
                </div>
              )}
            </div>

            {/* Footer nav */}
            <div className="shrink-0 px-4 py-3 border-t border-amber-500/15 flex items-center justify-between gap-3 bg-black/50">
              <button
                type="button"
                onClick={goBack}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-600/50 text-slate-300 hover:bg-slate-800/60 font-display text-sm tracking-wide"
              >
                <ChevronLeft className="w-4 h-4" />
                {step === 1 ? "Heroes" : "Back"}
              </button>

              {step < 3 ? (
                <button
                  type="button"
                  disabled={!canNext(step)}
                  onClick={goNext}
                  className="inline-flex items-center gap-1.5 min-w-[120px] justify-center px-5 py-2.5 rounded-lg font-display font-bold text-sm tracking-widest uppercase bg-gradient-to-b from-amber-500 to-amber-800 text-amber-50 border border-amber-400/40 shadow-[0_0_20px_rgba(246,201,69,0.25)] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!ready || saving}
                  onClick={() => void saveAndEnterPlay()}
                  className="inline-flex items-center gap-1.5 min-w-[140px] justify-center px-5 py-2.5 rounded-lg font-display font-bold text-sm tracking-widest uppercase bg-gradient-to-b from-amber-500 to-amber-800 text-amber-50 border border-amber-400/40 shadow-[0_0_24px_rgba(246,201,69,0.3)] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  {saving ? "Saving…" : cabinMode ? "Create · Board" : "Create & board"}
                </button>
              )}
            </div>
          </section>

          {/* RIGHT — always filled with real info for current selection */}
          <aside className="lg:col-span-4 min-h-0 flex flex-col rounded-xl border border-amber-700/35 bg-black/80 backdrop-blur-md shadow-[0_8px_40px_rgba(0,0,0,0.55)] overflow-hidden">
            <div className="px-3 py-2.5 border-b border-amber-500/15">
              <h2 className="font-display text-center text-xs tracking-[0.2em] text-amber-100/90 uppercase">
                {cls ? "Class Codex" : race ? "Race Codex" : "Codex"}
              </h2>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">
              {cls ? (
                <ClassSkillsPreview cls={cls} raceId={race?.id ?? raceId} />
              ) : harvestMode && race ? (
                <div className="space-y-3">
                  <div className="text-center">
                    <div className="font-display text-lg tracking-[0.15em] text-lime-100">UNARMED</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">{race.name} harvest kit</div>
                    <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-lime-500/30 bg-lime-500/10 text-[10px] font-mono text-lime-200/90">
                      Level 1 · tools only
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed text-center">
                    No combat skill tree yet. Race bonuses still apply; reclass later in play to unlock a full codex.
                  </p>
                  <RaceCodex race={race} />
                  <div className="rounded-lg border border-amber-500/20 bg-black/40 p-2">
                    <div className="font-display text-[10px] uppercase tracking-wider text-amber-200/70 mb-2">
                      Starting attributes (race only)
                    </div>
                    <StartingAttrGrid
                      raceId={race.id}
                      classId={null}
                      harvestMode
                    />
                  </div>
                </div>
              ) : race ? (
                <div className="space-y-3">
                  <RaceCodex race={race} />
                  <div className="rounded-lg border border-amber-500/20 bg-black/40 p-2">
                    <div className="font-display text-[10px] uppercase tracking-wider text-amber-200/70 mb-2">
                      Starting attributes (race)
                    </div>
                    <StartingAttrGrid raceId={race.id} classId={null} />
                  </div>
                  <div className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-3 text-center">
                    <p className="font-display text-[11px] text-amber-100/90">
                      Next: pick a class — stats combine race + class kit
                    </p>
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
                  <p className="font-display text-amber-200/80 text-base tracking-[0.2em] mb-3">NEW HERO</p>
                  <ol className="text-sm text-slate-400 leading-relaxed space-y-2 text-left list-decimal list-inside">
                    <li>Choose race — bonuses appear here</li>
                    <li>Choose class — skill icons + L1 attrs</li>
                    <li>Name & create — board the airship</li>
                  </ol>
                </div>
              )}
            </div>
          </aside>
            </main>
          </div>{/* main column */}
        </div>{/* body: rail + main */}

        {grudgeId && (
          <div className="pointer-events-none fixed bottom-3 right-3 z-20 font-mono text-[9px] px-2 py-1 rounded bg-black/70 border border-amber-500/20 text-amber-200/60">
            {grudgeId}
          </div>
        )}
      </div>
    </div>
  );
}

function RaceCodex({ race }: { race: (typeof GRUDGE_RACES)[number] }) {
  return (
    <div className="space-y-2">
      <div className="text-center">
        <div className="font-display text-lg tracking-[0.15em] text-amber-100">{race.name.toUpperCase()}</div>
        <p className="text-[12px] leading-relaxed text-amber-100/75 font-display mt-2 px-1">
          {race.lore || race.blurb}
        </p>
      </div>
      <div className="h-px bg-gradient-to-r from-transparent via-amber-600/40 to-transparent" />
      <ul className="space-y-1.5">
        {(race.bonuses || [race.blurb]).map((b) => (
          <li key={b} className="text-center font-display text-xs tracking-wider text-amber-200/85">
            · {b}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Race ± class starting attributes (canonical gameData tables). */
function StartingAttrGrid({
  raceId,
  classId,
  harvestMode,
}: {
  raceId?: string | null;
  classId?: string | null;
  harvestMode?: boolean;
}) {
  const attrs = getStartingAttributes({ raceId, classId, harvestMode });
  return (
    <div className="grid grid-cols-2 gap-1">
      {ATTRIBUTE_NAMES.map((attr) => {
        const Icon = ATTRIBUTE_ICON[attr];
        const def = ATTRIBUTE_DEFINITIONS[attr];
        const v = attrs[attr] ?? 0;
        return (
          <div
            key={attr}
            className={`flex items-center gap-1.5 px-1.5 py-1 rounded ${
              v > 0 ? "bg-amber-500/10" : "bg-slate-950/50"
            }`}
            title={def.fullDescription}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: def.color }} />
            <span className="text-[10px] text-slate-300 flex-1 truncate">{attr}</span>
            <span
              className={`font-mono text-[10px] ${
                v > 0 ? "text-amber-100 font-bold" : "text-slate-600"
              }`}
            >
              {v}
            </span>
          </div>
        );
      })}
    </div>
  );
}
