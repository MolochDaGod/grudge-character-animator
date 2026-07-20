import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Users, Hand, Ship, Home, Map, Swords } from "lucide-react";
import { RacePicker } from "../components/selector/RacePicker";
import { ClassPicker } from "../components/selector/ClassPicker";
import { SkillTree } from "../components/selector/SkillTree";
import { AttributeAllocator } from "../components/selector/AttributeAllocator";
import { DerivedStatsPanel } from "../components/selector/DerivedStatsPanel";
import { useGrudgeStore, makeGrudgeId } from "../hooks/useGrudgeStore";
import { useCharacterStore } from "../hooks/useCharacterStore";
import { useSaveCharacter } from "../hooks/useSaveCharacter";
import {
  GRUDGE_RACES, getClass, repoRaceIdFor, requiredPicks, madePicks,
  isBuildComplete, type ClassId, type GrudgeRaceId,
} from "../types/grudgeClasses";
import { RACES } from "../types/races";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import { ensureTutorialReturnTo } from "../lib/returnTo";
import { launchBuildToGame, setFoundryPlayDestination } from "../lib/launchToGame";
import type { WarlordsPlayDest } from "../lib/studioLinks";

const ENTER_DESTS: { id: WarlordsPlayDest; label: string; icon: React.ReactNode }[] = [
  { id: "home_island", label: "Home Island", icon: <Home className="w-3.5 h-3.5" /> },
  { id: "zone", label: "Open Zone", icon: <Map className="w-3.5 h-3.5" /> },
  { id: "lobby", label: "Lobby", icon: <Swords className="w-3.5 h-3.5" /> },
  { id: "tutorial", label: "Tutorial", icon: <Ship className="w-3.5 h-3.5" /> },
];

export function SelectorPage() {
  const [, navigate] = useLocation();
  const {
    raceId, classId, harvestMode, picks, attributePoints, grudgeId,
    setRace, setClass, setHarvestMode, togglePick, picksFor,
    setAttributePoints, resetAttributePoints, stampGrudgeId,
  } = useGrudgeStore();
  const setSelectedRace = useCharacterStore((s) => s.setSelectedRace);
  const setPendingPreset = useCharacterStore((s) => s.setPendingPreset);
  const { save, saving, error } = useSaveCharacter();
  const [playDest, setPlayDest] = useState<WarlordsPlayDest>("home_island");

  // Warlords create: default unarmed/harvest so new heroes can start live play immediately
  useEffect(() => {
    ensureTutorialReturnTo();
    if (!classId) setHarvestMode(true);
  }, [classId, setHarvestMode]);

  const race = raceId ? GRUDGE_RACES.find((r) => r.id === raceId) ?? null : null;
  const cls = !harvestMode && classId ? getClass(classId) ?? null : null;
  const classPicks = cls ? picksFor(cls.id) : {};
  const made = cls ? madePicks(cls, classPicks) : 0;
  const need = cls ? requiredPicks(cls) : 0;
  const buildComplete = cls ? isBuildComplete(cls, classPicks) : false;
  const ready = !!race && (!!cls || harvestMode);

  /**
   * Primary path: save hero to roster → enter Warlords live play (home / zone / lobby / tutorial).
   * Never open the 3D lab as the main funnel.
   */
  const saveAndEnterPlay = async () => {
    if (!race) return;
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
    if (id) return; // redirectAfterCharacterSave → Warlords with characterId

    // Offline soft launch
    launchBuildToGame(playDest === "tutorial" ? "tutorial" : "world");
  };

  return (
    <div
      className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col"
      style={{ backgroundImage: "radial-gradient(ellipse at 50% -10%, hsl(38 60% 22% / 0.25), transparent 55%)" }}
    >
      <StudioWorkspaceNav />
      <header className="relative rpg-panel border-b border-amber-500/25">
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-px rpg-rule" />
        <div className="max-w-6xl mx-auto flex items-center justify-between px-5 py-3">
          <div className="flex flex-col leading-none">
            <span className="font-display font-extrabold text-ember-glow tracking-[0.25em] text-xl">GRUDGE WARLORDS</span>
            <span className="text-[10px] uppercase tracking-[0.35em] text-amber-200/60">
              Foundry · make a hero for live play
            </span>
          </div>
          <div className="flex items-center gap-4">
            {grudgeId && (
              <span className="font-mono text-[10px] px-2 py-1 rounded bg-slate-900/70 border border-amber-500/20 text-amber-200/80">
                {grudgeId}
              </span>
            )}
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition"
            >
              <Users className="w-3.5 h-3.5" /> My 4 heroes
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-5 flex flex-col gap-6 pb-28">
        {/* Step 1 — Race */}
        <Section step={1} title="Choose Your Race">
          <RacePicker selected={raceId} onSelect={(id: GrudgeRaceId) => setRace(id)} />
        </Section>

        {/* Step 2 — Class */}
        <Section step={2} title="Choose Your Class">
          <ClassPicker
            selected={classId}
            onSelect={(id: ClassId) => setClass(id)}
            harvestSelected={harvestMode}
            onSelectHarvest={() => setHarvestMode(true)}
          />
        </Section>

        {/* Step 3 — Harvest summary (no skill tree for the gathering set) */}
        {harvestMode && (
          <Section step={3} title="Unarmed / Harvest — Gathering Loadout">
            <div className="rpg-frame p-5 flex items-start gap-4">
              <div
                className="flex-shrink-0 w-14 h-14 rounded-lg bg-slate-950/70 flex items-center justify-center ring-1 ring-lime-500/40"
                style={{ boxShadow: "inset 0 0 12px rgba(132,204,22,0.25)" }}
              >
                <Hand className="w-8 h-8 text-lime-400" strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <div className="font-display text-sm font-bold text-lime-300">No skill tree for the gathering set.</div>
                <div className="text-[11px] text-slate-400 leading-relaxed mt-1 max-w-xl">
                  The harvest loadout is a non-combat profile: it equips the <span className="text-amber-200">unarmed</span> gear
                  preset and the full harvest toolset (pick, axe, sickle, hoe, watering can) so you can gather in the scene.
                  Pick a combat class above if you want a skill tree and attribute build instead.
                </div>
              </div>
            </div>
          </Section>
        )}

        {/* Step 3 — Build */}
        {cls && (
          <Section step={3} title={`${cls.name} — Skill Tree & Attributes`}>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] uppercase tracking-wider text-amber-200/60">Skill Tree</span>
                  <span className={`font-mono text-[10px] px-2 py-0.5 rounded ${buildComplete ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-200"}`}>
                    {made} / {need} picked
                  </span>
                </div>
                <SkillTree
                  cls={cls}
                  picks={classPicks}
                  onToggle={(lvl: number, name: string, max: number) => togglePick(cls.id, lvl, name, max)}
                />
              </div>
              <div className="flex flex-col gap-5">
                <div className="rpg-frame p-4">
                  <AttributeAllocator
                    points={attributePoints}
                    onChange={setAttributePoints}
                    onReset={resetAttributePoints}
                  />
                </div>
                <div className="rpg-frame p-4">
                  <DerivedStatsPanel points={attributePoints} />
                </div>
              </div>
            </div>
          </Section>
        )}
      </main>

      {/* Sticky launch bar — save hero into 4-slot roster → Warlords live play */}
      <div className="fixed bottom-0 left-0 right-0 rpg-panel border-t border-amber-500/25 z-20">
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-px rpg-rule" />
        <div className="max-w-6xl mx-auto px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-[11px] text-slate-400 min-w-0 truncate">
            {race ? <span className="text-amber-100 font-display">{race.name}</span> : <span className="text-slate-500">Select a race</span>}
            {cls && <> <span className="text-slate-600">·</span> <span className="text-amber-100 font-display">{cls.name}</span></>}
            {harvestMode && <> <span className="text-slate-600">·</span> <span className="text-lime-300 font-display">Unarmed / Harvest</span></>}
            {error && <span className="text-red-400 ml-2">{error}</span>}
          </div>
          <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
            {ENTER_DESTS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setPlayDest(d.id)}
                className={`flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-display uppercase tracking-wider border ${
                  playDest === d.id
                    ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-100"
                    : "border-slate-600/50 text-slate-400 hover:text-amber-100"
                }`}
              >
                {d.icon}
                {d.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void saveAndEnterPlay()}
              disabled={!race || saving}
              className="rpg-btn-tex flex items-center gap-2 px-4 py-1.5 font-display font-bold text-sm disabled:opacity-30 disabled:cursor-not-allowed
                         shadow-[0_0_18px_rgba(52,211,153,0.35)]"
            >
              <Ship className="w-4 h-4" />
              {saving ? "Saving…" : "Save & enter live play"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Section({ step, title, children }: { step: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <span className="w-6 h-6 rounded-full flex items-center justify-center font-display font-bold text-xs bg-amber-500/15 text-ember-glow border border-amber-500/30">
          {step}
        </span>
        <h2 className="font-display text-base font-bold text-amber-100 tracking-wide">{title}</h2>
        <div className="flex-1 h-px rpg-rule" />
      </div>
      {children}
    </section>
  );
}
