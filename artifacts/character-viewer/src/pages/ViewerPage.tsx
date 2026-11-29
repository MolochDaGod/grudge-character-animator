import React, { useEffect } from "react";
import { useLocation } from "wouter";
import { Globe, Hammer, Swords } from "lucide-react";
import { launchBuildToGame } from "../lib/launchToGame";
import { Scene } from "../components/viewer/Scene";

import { PlayHudStudio } from "../components/viewer/PlayHudStudio";
import { usePlayModeCycle } from "../hooks/usePlayModeCycle";
import { SkillEffectOverlay } from "../components/viewer/SkillEffectOverlay";
import { StatusBar } from "../components/viewer/StatusBar";
import { BoneMapEditor } from "../components/viewer/BoneMapEditor";
import { EditorLayout } from "../components/editor/EditorLayout";
import { CastBarLab } from "../components/editor/CastBarLab";
import { EmoteRadial } from "../components/viewer/EmoteRadial";
import { FormRadial } from "../components/viewer/FormRadial";
import { FormAbilityBar } from "../components/viewer/FormAbilityBar";
import { StanceBar } from "../components/viewer/StanceBar";
import { GrimoirePanel } from "../components/viewer/GrimoirePanel";
import { useSkillHotkeys } from "../hooks/useSkillHotkeys";
import { useFormHotkeys } from "../hooks/useFormHotkeys";
import { useCharacterStore } from "../hooks/useCharacterStore";
import { useGrudgeStore, makeGrudgeId } from "../hooks/useGrudgeStore";
import { RACES } from "../types/races";
import { GRUDGE_CLASSES, productRaceIdFor } from "../types/grudgeClasses";
import { CLASS_DOMAIN, CLASS_FAMILY_GROUPS, CLASS_GEAR_PRESET } from "@workspace/game-content";
import { RACE_GEAR_PRESETS } from "../types/meshCatalog";
import { StudioWorkspaceNav } from "../components/studio/StudioWorkspaceNav";
import { parseViewerQuery } from "../lib/viewerQuery";
import { setActiveCharacterLocal } from "../lib/studioLinks";
import { bookIdFromClass } from "../types/classBooks";

import rpgBackdrop from "../assets/rpg-bg.png";

export function ViewerPage() {
  const [, navigate] = useLocation();
  useSkillHotkeys();
  useFormHotkeys();
  usePlayModeCycle();
  const {
    isLoading,
    selectedRace,
    setSelectedRace,
    selectedTextureUrl,
    setSelectedTextureUrl,
    showBoneMapEditor,
    setShowBoneMapEditor,
    meshNames,
    applyGearPreset,
    pendingPresetId,
    setPendingPreset,
    pendingPrefabVisual,
    setPendingPrefabVisual,
    setVisibleMeshes,
    setActiveWeapon,
  } = useCharacterStore();
  const grudgeId = useGrudgeStore((s) => s.grudgeId);
  const raceId = useGrudgeStore((s) => s.raceId);
  const classId = useGrudgeStore((s) => s.classId);
  const harvestMode = useGrudgeStore((s) => s.harvestMode);
  const canLaunch = !!raceId && (!!classId || harvestMode);
  const stampGrudgeId = useGrudgeStore((s) => s.stampGrudgeId);
  const setRace = useGrudgeStore((s) => s.setRace);
  const setClass = useGrudgeStore((s) => s.setClass);
  const applyClassBook = useCharacterStore((s) => s.applyClassBook);

  const [viewerSex, setViewerSex] = React.useState<"male" | "female">("male");

  useEffect(() => {
    const q = parseViewerQuery();
    if (q.race && q.race.id !== selectedRace.id) setSelectedRace(q.race);
    if (q.race) setRace(productRaceIdFor(q.race.id));
    setViewerSex(q.sex);
    // Only apply class gear preset from URL if no hero-specific visual is queued.
    // Roster heroes set pendingPrefabVisual with exact meshes — don't override with generic class gear.
    if (q.classId) {
      setClass(q.classId);
      if (!pendingPrefabVisual) {
        setPendingPreset(CLASS_GEAR_PRESET[q.classId] ?? q.classId);
      }
    }
    if (q.characterId) setActiveCharacterLocal(q.characterId);
    // applyClassBook was added in 27f0821 but never implemented in the store
    // Optional call prevents crash when function is undefined
    if (typeof applyClassBook === "function") {
      applyClassBook(q.bookId);
    }
    // Hydrate once from the URL — store then owns edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // applyClassBook was added in 27f0821 but never implemented in the store
    // Optional call prevents crash when function is undefined
    if (typeof applyClassBook === "function") {
      applyClassBook(bookIdFromClass(classId, parseViewerQuery().rawClass));
    }
  }, [classId, applyClassBook]);
  const launchTutorial = () => {
    if (!canLaunch || !raceId) return;
    if (!grudgeId && classId) stampGrudgeId(makeGrudgeId(raceId, classId));
    // Leave /viewer for Warlords tutorial (unarmed start) — never stay on this page
    launchBuildToGame("tutorial");
  };

  // Lock page scroll only while the 3D viewer is mounted; other routes
  // (landing/selector, roster) scroll normally (body defaults to overflow-y:auto).
  useEffect(() => {
    document.body.classList.add("viewer-locked");
    return () => document.body.classList.remove("viewer-locked");
  }, []);

  // Roster hand-off: canonical per-hero meshes (weapon spread + skin tint).
  useEffect(() => {
    if (!pendingPrefabVisual || meshNames.length === 0) return;
    setVisibleMeshes(pendingPrefabVisual.visibleMeshes);
    setActiveWeapon(pendingPrefabVisual.animPack);
    const base = selectedRace.textureUrl;
    const tint = pendingPrefabVisual.skinTint.replace("#", "");
    setSelectedTextureUrl(`${base}#tint-${tint}`);
    setPendingPrefabVisual(null);
    setPendingPreset(null);
  }, [
    pendingPrefabVisual,
    meshNames,
    selectedRace.textureUrl,
    setVisibleMeshes,
    setActiveWeapon,
    setSelectedTextureUrl,
    setPendingPrefabVisual,
    setPendingPreset,
  ]);

  // GRUDGE hand-off: when the Foundry requested a preset, apply it once the
  // model's meshes are known (covers both same-race and race-change loads),
  // then clear the one-shot request so manual edits aren't clobbered.
  useEffect(() => {
    if (pendingPrefabVisual || !pendingPresetId || meshNames.length === 0) return;
    const presets = RACE_GEAR_PRESETS[selectedRace.id] ?? [];
    const want = pendingPresetId === "knight" ? "worge" : pendingPresetId;
    const preset =
      presets.find((p) => p.id === want) ??
      presets.find((p) => p.id === "warrior") ??
      presets.find((p) => p.id === "unarmed");
    if (preset) applyGearPreset(preset, meshNames);
    setPendingPreset(null);
  }, [pendingPresetId, meshNames, selectedRace.id, applyGearPreset, setPendingPreset]);

  const variants = selectedRace.textureVariants ?? [];

  const sceneViewport = (
    <div
      className="absolute inset-0 bg-cover bg-center"
      style={{ backgroundImage: `url(${rpgBackdrop})` }}
    >
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/70 via-transparent to-slate-950/85" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(ellipse at 50% 42%, transparent 38%, rgba(2,4,10,0.55) 100%)" }}
      />
      <div className="absolute inset-0" data-scene-anchor>
        <Scene race={selectedRace} textureUrl={selectedTextureUrl} sex={viewerSex} />
      </div>
      <SkillEffectOverlay />
      <CastBarLab />
      <CombatHud />
      <StanceBar />
      <PlayHudStudio />
      <EmoteRadial />
      <GrimoirePanel />
      <FormRadial />
      <FormAbilityBar />
    </div>
  );

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden">
      <StudioWorkspaceNav compact />
      <header className="relative flex items-center gap-3 px-4 py-2 flex-shrink-0 rpg-panel border-b border-amber-500/25">
        {/* Bottom gold rule */}
        <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-px rpg-rule" />

        {/* Brand */}
        <div className="flex items-center gap-2.5 flex-shrink-0">
          <div
            className="w-8 h-8 rounded-md flex items-center justify-center text-white font-display font-bold text-xs shadow-lg ring-1 ring-amber-300/40"
            style={{ background: selectedRace.color, boxShadow: `0 0 14px ${selectedRace.color}66` }}
          >
            {selectedRace.abbr}
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display font-bold text-ember-glow tracking-wider text-sm whitespace-nowrap">
              {selectedRace.name}
            </span>
            <span className="text-[9px] uppercase tracking-[0.28em] text-amber-200/60 whitespace-nowrap">
              Warlords Character Studio
            </span>
          </div>
        </div>

        <div className="h-6 w-px bg-amber-500/20 flex-shrink-0" />

        {/* Sex toggle */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setViewerSex("male")}
            className={`px-2 py-1 rounded-md text-[10px] font-display font-semibold uppercase tracking-wide transition-all border ${
              viewerSex === "male"
                ? "bg-slate-700 border-amber-500/40 text-amber-100 shadow-sm"
                : "bg-slate-900/50 border-amber-500/15 text-slate-500 hover:text-slate-300 hover:border-amber-400/30"
            }`}
          >
            Male
          </button>
          <button
            onClick={() => setViewerSex("female")}
            className={`px-2 py-1 rounded-md text-[10px] font-display font-semibold uppercase tracking-wide transition-all border ${
              viewerSex === "female"
                ? "bg-slate-700 border-amber-500/40 text-amber-100 shadow-sm"
                : "bg-slate-900/50 border-amber-500/15 text-slate-500 hover:text-slate-300 hover:border-amber-400/30"
            }`}
          >
            Female
          </button>
        </div>

        <div className="h-6 w-px bg-amber-500/20 flex-shrink-0" />

        {/* Race selector */}
        <div className="flex items-center gap-1">
          {RACES.map((race) => (
            <button
              key={race.id}
              onClick={() => setSelectedRace(race)}
              title={race.name}
              className={`px-2.5 py-1 rounded-md text-xs font-display font-semibold tracking-wide transition-all border ${
                selectedRace.id === race.id
                  ? "text-white border-transparent shadow-md"
                  : "bg-slate-900/50 border-amber-500/15 text-slate-400 hover:text-amber-100 hover:border-amber-400/50"
              }`}
              style={
                selectedRace.id === race.id
                  ? { background: race.color, borderColor: race.color, boxShadow: `0 0 12px ${race.color}55` }
                  : {}
              }
            >
              {race.name}
            </button>
          ))}
        </div>

        <div className="h-6 w-px bg-amber-500/20 flex-shrink-0" />
        <div className="flex items-center gap-2 flex-wrap max-w-[40rem]">
          {CLASS_FAMILY_GROUPS.map((g) => (
            <div key={g.family} className="flex items-center gap-1">
              <span className="text-[8px] uppercase tracking-widest text-amber-200/45 pr-0.5">
                {g.label}
              </span>
              {g.ids.map((id) => {
                const cls = GRUDGE_CLASSES.find((c) => c.id === id);
                if (!cls) return null;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    onClick={() => {
                      setClass(cls.id);
                      setPendingPreset(CLASS_GEAR_PRESET[cls.id] ?? cls.id);
                      applyClassBook(bookIdFromClass(cls.id, cls.id));
                    }}
                    title={`${CLASS_DOMAIN[cls.id].domain} — ${cls.desc}`}
                    className={`px-2 py-1 rounded-md text-[10px] font-display font-semibold uppercase tracking-wide transition-all border ${
                      classId === cls.id
                        ? "text-white border-transparent shadow-md"
                        : "bg-slate-900/50 border-amber-500/15 text-slate-400 hover:text-amber-100 hover:border-amber-400/50"
                    }`}
                    style={
                      classId === cls.id
                        ? { background: cls.color, borderColor: cls.color, boxShadow: `0 0 10px ${cls.color}55` }
                        : {}
                    }
                  >
                    {cls.name}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        {classId && CLASS_DOMAIN[classId] && (
          <span className="text-[9px] text-amber-100/70 max-w-[14rem] truncate" title={CLASS_DOMAIN[classId].domain}>
            {CLASS_DOMAIN[classId].label} · {CLASS_DOMAIN[classId].domain}
          </span>
        )}

        {/* Texture variant selector */}
        {variants.length > 1 && (
          <>
            <div className="h-6 w-px bg-amber-500/20 flex-shrink-0" />
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className="text-[10px] uppercase tracking-wider text-amber-200/50">Garb</span>
              <select
                value={selectedTextureUrl}
                onChange={(e) => setSelectedTextureUrl(e.target.value)}
                className="text-xs bg-slate-900/80 border border-amber-500/25 text-amber-50 rounded-md px-2 py-1
                           focus:outline-none focus:border-amber-400 cursor-pointer"
              >
                {variants.map((v) => (
                  <option key={v.url} value={v.url}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <div className="ml-auto flex items-center gap-3 flex-shrink-0">
          {isLoading && (
            <span className="text-xs text-amber-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block shadow-[0_0_8px_2px_rgba(251,191,36,0.6)]" />
              Summoning...
            </span>
          )}
          {grudgeId && (
            <span className="font-mono text-[10px] px-2 py-1 rounded bg-slate-900/70 border border-amber-500/20 text-amber-200/80">
              {grudgeId}
            </span>
          )}
          <button
            onClick={launchTutorial}
            disabled={!canLaunch}
            title={canLaunch ? "Load this build into Warlords tutorial with production HUD" : "Pick a race and class in the Foundry first"}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-display font-bold uppercase tracking-wider border border-emerald-500/40 bg-emerald-950/50 text-emerald-200 hover:bg-emerald-900/60 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <Swords className="w-3.5 h-3.5" /> Warlords Tutorial
          </button>
          <button
            onClick={() => canLaunch && launchBuildToGame("world")}
            disabled={!canLaunch}
            title="Jump straight into /world with this build"
            className="flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-display uppercase tracking-wider text-slate-400 border border-slate-600/50 hover:text-amber-200 hover:border-amber-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition"
          >
            <Globe className="w-3 h-3" /> /world
          </button>
          <button
            onClick={() => navigate("/foundry")}
            title="Back to the Character Foundry"
            className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition"
          >
            <Hammer className="w-3.5 h-3.5" /> Foundry
          </button>
        </div>
      </header>

      <EditorLayout scene={<div className="absolute inset-0">{sceneViewport}</div>} />

      <StatusBar />
      {showBoneMapEditor && <BoneMapEditor />}
    </div>
  );
}

/**
 * Top-left combat readout. Shows the live hit / block / taken tally over the
 * scene only while combat is enabled (in the Weapons → Combat Trainer panel).
 */
function CombatHud() {
  const combat = useCharacterStore((s) => s.combat);
  const stats = useCharacterStore((s) => s.combatStats);
  if (!combat.enabled) return null;
  return (
    <div className="pointer-events-none absolute top-3 left-3 z-20 rounded-md border border-rose-500/30 bg-slate-950/70 px-3 py-2 backdrop-blur-sm">
      <div className="text-[9px] font-display font-semibold uppercase tracking-wider text-rose-300/80 mb-1">
        Combat
      </div>
      <div className="flex gap-3">
        <div className="text-center">
          <div className="text-base font-bold leading-none text-cyan-300">{stats.hits}</div>
          <div className="text-[8px] uppercase tracking-wider text-slate-500">Hits</div>
        </div>
        <div className="text-center">
          <div className="text-base font-bold leading-none text-sky-300">{stats.blocks}</div>
          <div className="text-[8px] uppercase tracking-wider text-slate-500">Blocks</div>
        </div>
        <div className="text-center">
          <div className="text-base font-bold leading-none text-rose-400">{stats.taken}</div>
          <div className="text-[8px] uppercase tracking-wider text-slate-500">Taken</div>
        </div>
      </div>
    </div>
  );
}
