import { useLocation } from "wouter";
import { Star, Swords, Globe } from "lucide-react";
import { launchBuildToGame } from "../lib/launchToGame";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import {
  prefabsByFaction,
  prefabClassSkills,
  prefabWeaponSkills,
  prefabAnimationKeys,
  prefabGrudgeId,
  prefabVisual,
  type PrefabCharacter,
  type FactionDef,
  type ClassId as GcClassId,
  type PrefabRaceId,
} from "@workspace/game-content";
import { useGrudgeStore } from "../hooks/useGrudgeStore";
import { useCharacterStore } from "../hooks/useCharacterStore";
import {
  getClass,
  repoRaceIdFor,
  type ClassId,
  type ClassPicks,
  type GrudgeClass,
  type GrudgeRaceId,
} from "../types/grudgeClasses";
import { RACES } from "../types/races";
import { uiAssetUrl } from "../config/assets";

const RACE_LABEL: Record<string, string> = {
  human: "Human",
  barbarian: "Barbarian",
  dwarf: "Dwarf",
  elf: "Elf",
  orc: "Orc",
  undead: "Undead",
};

const CLASS_LABEL: Record<ClassId, string> = {
  mage: "Mage",
  priest: "Priest",
  warrior: "Warrior",
  raider: "Raider",
  ranger: "Ranger",
  thief: "Thief",
  worge: "Worg",
  verduror: "Verduror",
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Compile-time guard: the cross-module `as ClassId` / `as GrudgeRaceId` casts below
// are only safe while these id unions stay identical. If either side drifts, these
// assignments fail to compile (the type collapses to `never`), forcing a fix.
type Exact<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const _classIdGuard: Exact<GcClassId, ClassId> = true;
const _raceIdGuard: Exact<PrefabRaceId, GrudgeRaceId> = true;
void _classIdGuard;
void _raceIdGuard;

/** First N skills of every non-auto tier — a sensible default loadout. */
function defaultPicks(cls: GrudgeClass): ClassPicks {
  const out: ClassPicks = {};
  for (const t of cls.tiers) {
    if (t.auto) continue;
    out[t.lvl] = t.skills.slice(0, t.picks).map((s) => s.n);
  }
  return out;
}

export function RosterPage() {
  const [, navigate] = useLocation();
  const groups = prefabsByFaction();
  const activePrefabId = useGrudgeStore((s) => s.activePrefabId);
  const { setRace, setClass, setClassPicks, stampGrudgeId, setActivePrefab } = useGrudgeStore();
  const setSelectedRace = useCharacterStore((s) => s.setSelectedRace);
  const setPendingPreset = useCharacterStore((s) => s.setPendingPreset);
  const setPendingPrefabVisual = useCharacterStore((s) => s.setPendingPrefabVisual);

  /** Save a prefab as the active build (persists to localStorage). */
  function selectPrefab(p: PrefabCharacter) {
    const cls = getClass(p.classId as ClassId);
    if (!cls) return;
    setRace(p.raceId as GrudgeRaceId);
    setClass(p.classId as ClassId);
    setClassPicks(p.classId as ClassId, defaultPicks(cls));
    stampGrudgeId(prefabGrudgeId(p));
    setActivePrefab(p.id);
  }

  /** Save + hand off into the 3D viewer. */
  function testInScene(p: PrefabCharacter) {
    const cls = getClass(p.classId as ClassId);
    const repoRace = RACES.find((r) => r.id === repoRaceIdFor(p.raceId as GrudgeRaceId));
    if (!cls || !repoRace) return;
    selectPrefab(p);
    setSelectedRace(repoRace);
    const vis = prefabVisual(p);
    setPendingPrefabVisual({
      visibleMeshes: vis.visibleMeshes,
      animPack: vis.animPack,
      skinTint: vis.skinTint,
    });
    setPendingPreset(null);
    navigate("/viewer");
  }

  /** Save prefab + launch grudge-game Warlords tutorial with production HUD. */
  function playTutorial(p: PrefabCharacter) {
    selectPrefab(p);
    launchBuildToGame("tutorial");
  }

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
            <span className="text-[10px] uppercase tracking-[0.35em] text-amber-200/60">Hero Roster · 24 Canonical Warlords Prefabs</span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-5 py-6 flex flex-col gap-10">
        {groups.map(({ faction, prefabs }) => (
          <FactionSection key={faction.id} faction={faction}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {prefabs.map((p) => (
                <WarlordCard
                  key={p.id}
                  prefab={p}
                  faction={faction}
                  active={activePrefabId === p.id}
                  onSelect={() => selectPrefab(p)}
                  onTest={() => testInScene(p)}
                  onTutorial={() => playTutorial(p)}
                />
              ))}
            </div>
          </FactionSection>
        ))}
      </main>
    </div>
  );
}

function FactionSection({
  faction,
  children,
}: {
  faction: FactionDef;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <img
          src={uiAssetUrl(`/assets/emblems/${faction.id}.webp`)}
          alt=""
          className="w-9 h-9 object-contain drop-shadow"
          style={{ filter: "drop-shadow(0 0 6px " + faction.color + "55)" }}
        />
        <div className="flex flex-col leading-tight">
          <h2 className="font-display text-lg font-bold tracking-wide" style={{ color: faction.color }}>
            {faction.name}
          </h2>
          <span className="text-[11px] italic text-slate-400">“{faction.motto}”</span>
        </div>
        <div className="flex-1 h-px rpg-rule" />
      </div>
      {children}
    </section>
  );
}

function WarlordCard({
  prefab,
  faction,
  active,
  onSelect,
  onTest,
  onTutorial,
}: {
  prefab: PrefabCharacter;
  faction: FactionDef;
  active: boolean;
  onSelect: () => void;
  onTest: () => void;
  onTutorial: () => void;
}) {
  const classSkills = prefabClassSkills(prefab);
  const weaponSkills = prefabWeaponSkills(prefab);
  const animCount = prefabAnimationKeys(prefab).length;
  const signature = [...classSkills.slice(0, 2).map((s) => s.label), ...weaponSkills.slice(0, 1).map((s) => s.label)];

  return (
    <div
      onClick={onSelect}
      className={`group relative rounded-xl overflow-hidden cursor-pointer transition-all ${
        active ? "ring-2 scale-[1.015]" : "hover:-translate-y-0.5"
      }`}
      style={{
        border: `1px solid ${faction.color}${active ? "" : "44"}`,
        boxShadow: active ? `0 0 22px ${faction.color}66` : undefined,
      }}
    >
      {/* art / emblem */}
      <div
        className="relative h-28 flex items-center justify-center"
        style={{ background: `radial-gradient(ellipse at 50% 30%, ${faction.color}33, #0b1120 70%)` }}
      >
        <img
          src={uiAssetUrl(`/assets/emblems/${prefab.raceId}.webp`)}
          alt=""
          className="h-24 w-24 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)] group-hover:scale-105 transition-transform"
        />
        {/* faction badge */}
        <img
          src={uiAssetUrl(`/assets/emblems/${faction.id}.webp`)}
          alt={faction.name}
          title={faction.name}
          className="absolute top-1.5 right-1.5 w-7 h-7 object-contain"
        />
        {/* stars */}
        <div className="absolute bottom-1.5 left-2 flex gap-0.5 leading-none" style={{ color: "#fbbf24" }}>
          {Array.from({ length: prefab.stars }).map((_, i) => (
            <Star key={i} className="w-3 h-3" fill="currentColor" strokeWidth={0} />
          ))}
        </div>
      </div>

      {/* body */}
      <div className="bg-slate-900/90 p-2.5 flex flex-col gap-2">
        <div className="leading-tight">
          <div className="font-display font-bold text-[13px] text-amber-100 truncate" title={prefab.name}>
            {prefab.name}
          </div>
          <div className="text-[10px] italic text-slate-400 truncate">{prefab.title}</div>
        </div>

        <div className="text-[10px] uppercase tracking-wider text-slate-500">
          {RACE_LABEL[prefab.raceId]} · {CLASS_LABEL[prefab.classId as ClassId]} ·{" "}
          {prefab.apiWeapon}
          {prefab.offhand ? ` + ${prefab.offhand}` : ""}
          {prefab.twoHanded ? " (2H)" : ""}
        </div>

        {/* stats */}
        <div className="grid grid-cols-4 gap-1 text-center">
          <Stat label="HP" value={prefab.stats.hp} color="#ef4444" />
          <Stat label="ATK" value={prefab.stats.atk} color="#f59e0b" />
          <Stat label="DEF" value={prefab.stats.def} color="#38bdf8" />
          <Stat label="SPD" value={prefab.stats.spd} color="#22c55e" />
        </div>

        {/* signature skills */}
        <div className="flex flex-wrap gap-1">
          {signature.map((s) => (
            <span
              key={s}
              className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700 text-slate-300"
            >
              {s}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[9px] text-slate-500">{animCount} anims</span>
          <div className="flex gap-1">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTutorial();
              }}
              title="Play in Warlords tutorial (/game/tutorial)"
              className="flex items-center gap-1 px-2 py-1 rounded-md font-display text-[9px] font-bold uppercase tracking-wider border border-emerald-500/40 text-emerald-200 bg-emerald-950/40 hover:bg-emerald-900/50 transition-all"
            >
              <Globe className="w-3 h-3" /> Tutorial
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onTest();
              }}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md font-display text-[10px] font-bold uppercase tracking-wider text-black transition-all"
              style={{ background: faction.color }}
            >
              <Swords className="w-3 h-3" /> Lab
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex flex-col leading-none">
      <span className="font-mono text-[12px] font-bold" style={{ color }}>
        {value}
      </span>
      <span className="text-[8px] uppercase tracking-wider text-slate-500">{label}</span>
    </div>
  );
}
