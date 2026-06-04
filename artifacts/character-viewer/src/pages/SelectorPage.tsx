import { useLocation } from "wouter";
import { RacePicker } from "../components/selector/RacePicker";
import { ClassPicker } from "../components/selector/ClassPicker";
import { SkillTree } from "../components/selector/SkillTree";
import { AttributeAllocator } from "../components/selector/AttributeAllocator";
import { DerivedStatsPanel } from "../components/selector/DerivedStatsPanel";
import { useGrudgeStore, makeGrudgeId } from "../hooks/useGrudgeStore";
import { useCharacterStore } from "../hooks/useCharacterStore";
import {
  GRUDGE_RACES, getClass, repoRaceIdFor, requiredPicks, madePicks,
  isBuildComplete, type ClassId, type GrudgeRaceId,
} from "../types/grudgeClasses";
import { RACES } from "../types/races";

export function SelectorPage() {
  const [, navigate] = useLocation();
  const {
    raceId, classId, picks, attributePoints, grudgeId,
    setRace, setClass, togglePick, picksFor,
    setAttributePoints, resetAttributePoints, stampGrudgeId,
  } = useGrudgeStore();
  const setSelectedRace = useCharacterStore((s) => s.setSelectedRace);
  const setPendingPreset = useCharacterStore((s) => s.setPendingPreset);

  const race = raceId ? GRUDGE_RACES.find((r) => r.id === raceId) ?? null : null;
  const cls = classId ? getClass(classId) ?? null : null;
  const classPicks = classId ? picksFor(classId) : {};
  const made = cls ? madePicks(cls, classPicks) : 0;
  const need = cls ? requiredPicks(cls) : 0;
  const buildComplete = cls ? isBuildComplete(cls, classPicks) : false;
  const ready = !!race && !!cls;

  const enterViewer = () => {
    if (!race || !cls) return;
    const repoRace = RACES.find((r) => r.id === repoRaceIdFor(race.id));
    if (!repoRace) return;
    const id = makeGrudgeId(race.id as GrudgeRaceId, cls.id);
    stampGrudgeId(id);
    setSelectedRace(repoRace);
    // Worg has no dedicated mesh preset → presetId already falls back to warrior.
    setPendingPreset(cls.presetId);
    navigate("/viewer");
  };

  return (
    <div
      className="min-h-screen w-full bg-slate-950 text-slate-100"
      style={{ backgroundImage: "radial-gradient(ellipse at 50% -10%, hsl(38 60% 22% / 0.25), transparent 55%)" }}
    >
      <header className="relative rpg-panel border-b border-amber-500/25">
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-px rpg-rule" />
        <div className="max-w-6xl mx-auto flex items-center justify-between px-5 py-3">
          <div className="flex flex-col leading-none">
            <span className="font-display font-extrabold text-ember-glow tracking-[0.25em] text-xl">GRUDGE WARLORDS</span>
            <span className="text-[10px] uppercase tracking-[0.35em] text-amber-200/60">Character Foundry</span>
          </div>
          <div className="flex items-center gap-4">
            {grudgeId && (
              <span className="font-mono text-[10px] px-2 py-1 rounded bg-slate-900/70 border border-amber-500/20 text-amber-200/80">
                {grudgeId}
              </span>
            )}
            <button
              onClick={() => navigate("/roster")}
              className="text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition"
            >
              ★ Roster
            </button>
            <button
              onClick={() => (ready ? enterViewer() : navigate("/viewer"))}
              className="text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition"
            >
              Open Viewer →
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
          <ClassPicker selected={classId} onSelect={(id: ClassId) => setClass(id)} />
        </Section>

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
                <div className="rpg-panel rounded-lg border border-amber-500/15 p-3">
                  <AttributeAllocator
                    points={attributePoints}
                    onChange={setAttributePoints}
                    onReset={resetAttributePoints}
                  />
                </div>
                <div className="rpg-panel rounded-lg border border-amber-500/15 p-3">
                  <DerivedStatsPanel points={attributePoints} />
                </div>
              </div>
            </div>
          </Section>
        )}
      </main>

      {/* Sticky launch bar */}
      <div className="fixed bottom-0 left-0 right-0 rpg-panel border-t border-amber-500/25 z-20">
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-px rpg-rule" />
        <div className="max-w-6xl mx-auto px-5 py-3 flex items-center justify-between gap-4">
          <div className="text-[11px] text-slate-400 min-w-0 truncate">
            {race ? <span className="text-amber-100 font-display">{race.name}</span> : <span className="text-slate-500">Select a race</span>}
            {cls && <> <span className="text-slate-600">·</span> <span className="text-amber-100 font-display">{cls.name}</span></>}
            {ready && !buildComplete && <span className="text-amber-300/70"> · skill tree optional, build anytime</span>}
          </div>
          <button
            onClick={enterViewer}
            disabled={!ready}
            className="flex-shrink-0 px-5 py-2 rounded-lg font-display font-bold text-sm transition-all disabled:opacity-30 disabled:cursor-not-allowed
                       bg-amber-500 hover:bg-amber-400 text-black shadow-[0_0_18px_rgba(251,191,36,0.4)]"
          >
            Load / Test in Scene ⚔
          </button>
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
