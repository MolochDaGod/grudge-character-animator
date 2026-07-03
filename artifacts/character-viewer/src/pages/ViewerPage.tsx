import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Hammer, Swords, Loader2, AlertCircle } from "lucide-react";
import { useSaveCharacter } from "../hooks/useSaveCharacter";
import { playUrlForReturn } from "../lib/returnTo";
import { Scene } from "../components/viewer/Scene";
import { AnimationPanel } from "../components/viewer/AnimationPanel";
import { MeshPanel } from "../components/viewer/MeshPanel";
import { EditPanel } from "../components/viewer/EditPanel";
import { ControlsPanel } from "../components/viewer/ControlsPanel";
import { ExportPanel } from "../components/viewer/ExportPanel";
import { WeaponPanel } from "../components/viewer/WeaponPanel";
import { HarvestPanel } from "../components/viewer/HarvestPanel";
import { BodyPanel } from "../components/viewer/BodyPanel";
import { SkillPanel } from "../components/viewer/SkillPanel";
import { SkillForgePanel } from "../components/viewer/SkillForgePanel";
import { SkillHotbar } from "../components/viewer/SkillHotbar";
import { SkillEffectOverlay } from "../components/viewer/SkillEffectOverlay";
import { StatusBar } from "../components/viewer/StatusBar";
import { BoneMapEditor } from "../components/viewer/BoneMapEditor";
import { EmoteRadial } from "../components/viewer/EmoteRadial";
import { FormRadial } from "../components/viewer/FormRadial";
import { FormAbilityBar } from "../components/viewer/FormAbilityBar";
import { StanceBar } from "../components/viewer/StanceBar";
import { GrimoirePanel } from "../components/viewer/GrimoirePanel";
import { HeavyStage } from "../components/viewer/grudges/HeavyStage";
import { HeavyClipBrowser } from "../components/viewer/grudges/HeavyClipBrowser";
import { useSkillHotkeys } from "../hooks/useSkillHotkeys";
import { useFormHotkeys } from "../hooks/useFormHotkeys";
import { useCharacterStore } from "../hooks/useCharacterStore";
import { useGrudgeStore } from "../hooks/useGrudgeStore";
import { RACES } from "../types/races";
import { RACE_GEAR_PRESETS } from "../types/meshCatalog";
import { BIP001_ORDERED } from "../types/boneMap";
import rpgBackdrop from "../assets/rpg-bg.png";

type SideTab = "animations" | "meshes" | "edit" | "body" | "controls" | "weapons" | "harvest" | "skills" | "forge" | "export" | "map" | "grudges";

const TAB_LABELS: Record<SideTab, string> = {
  animations: "Anims",
  meshes:     "Meshes",
  edit:       "Edit",
  body:       "Body",
  controls:   "View",
  weapons:    "Wpns",
  harvest:    "Harvest",
  skills:     "Skills",
  forge:      "Forge",
  export:     "Export",
  map:        "Map",
  grudges:    "Grudges",
};

export function ViewerPage() {
  const [activeTab, setActiveTab] = useState<SideTab>("animations");
  const [, navigate] = useLocation();
  useSkillHotkeys();
  useFormHotkeys();
  const {
    isLoading,
    selectedRace,
    setSelectedRace,
    selectedTextureUrl,
    setSelectedTextureUrl,
    boneMap,
    showBoneMapEditor,
    setShowBoneMapEditor,
    meshNames,
    applyGearPreset,
    pendingPresetId,
    setPendingPreset,
  } = useCharacterStore();
  const grudgeId = useGrudgeStore((s) => s.grudgeId);
  const raceId = useGrudgeStore((s) => s.raceId);
  const { save, saving, error: saveError } = useSaveCharacter();
  const playUrl = playUrlForReturn();

  // Lock page scroll only while the 3D viewer is mounted; other routes
  // (landing/selector, roster) scroll normally (body defaults to overflow-y:auto).
  useEffect(() => {
    document.body.classList.add("viewer-locked");
    return () => document.body.classList.remove("viewer-locked");
  }, []);

  // Bare /viewer bookmarks skip the Foundry — send builders back to entry.
  useEffect(() => {
    if (!raceId && !grudgeId) {
      navigate("/");
    }
  }, [raceId, grudgeId, navigate]);

  // GRUDGE hand-off: when the Foundry requested a preset, apply it once the
  // model's meshes are known (covers both same-race and race-change loads),
  // then clear the one-shot request so manual edits aren't clobbered.
  useEffect(() => {
    if (!pendingPresetId || meshNames.length === 0) return;
    const presets = RACE_GEAR_PRESETS[selectedRace.id] ?? [];
    const preset =
      presets.find((p) => p.id === pendingPresetId) ??
      presets.find((p) => p.id === "warrior") ??
      presets.find((p) => p.id === "unarmed");
    if (preset) applyGearPreset(preset, meshNames);
    setPendingPreset(null);
  }, [pendingPresetId, meshNames, selectedRace.id, applyGearPreset, setPendingPreset]);

  const variants = selectedRace.textureVariants ?? [];
  const mappedCount = Object.keys(boneMap).length;

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden">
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
              Character Viewer
            </span>
          </div>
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
            onClick={() => navigate("/foundry")}
            title="Back to the Character Foundry"
            className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition"
          >
            <Hammer className="w-3.5 h-3.5" /> Foundry
          </button>
          <button
            onClick={() => navigate("/")}
            title="Character Studio hub"
            className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-400 hover:text-amber-200 transition"
          >
            Hub
          </button>
          <button
            disabled={saving || !raceId}
            onClick={() => void save()}
            title="Save to account and return to Warlords"
            className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider px-2.5 py-1 rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Swords className="w-3.5 h-3.5" />}
            Save &amp; Play
          </button>
          <a
            href={playUrl}
            className="flex items-center gap-1.5 text-[11px] font-display uppercase tracking-wider text-slate-500 hover:text-amber-200 transition"
          >
            Exit
          </a>
        </div>
      </header>

      {saveError && (
        <div className="flex items-center gap-2 px-4 py-1.5 bg-rose-950/80 border-b border-rose-500/30 text-rose-200 text-[11px]">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          {saveError}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <main
          className="flex-1 min-w-0 relative bg-cover bg-center"
          style={{ backgroundImage: `url(${rpgBackdrop})` }}
        >
          {/* Atmospheric overlays: darken top/bottom for legibility, gentle vignette */}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/70 via-transparent to-slate-950/85" />
          <div
            className="pointer-events-none absolute inset-0"
            style={{ background: "radial-gradient(ellipse at 50% 42%, transparent 38%, rgba(2,4,10,0.55) 100%)" }}
          />
          {activeTab === "grudges" ? (
            <div className="absolute inset-0">
              <HeavyStage />
            </div>
          ) : (
            <>
              <div className="absolute inset-0" data-scene-anchor>
                <Scene race={selectedRace} textureUrl={selectedTextureUrl} />
              </div>
              <GrimoirePanel />
              <SkillEffectOverlay />
              <CombatHud />
              <StanceBar />
              <SkillHotbar />
              <EmoteRadial />
              <FormRadial />
              <FormAbilityBar />
            </>
          )}
        </main>

        <aside className="w-64 flex-shrink-0 rpg-panel border-l border-amber-500/25 flex flex-col min-h-0">
          <div className="tab-scroll flex flex-nowrap overflow-x-auto border-b border-amber-500/20 flex-shrink-0">
            {(["animations", "meshes", "edit", "body", "controls", "weapons", "harvest", "skills", "forge", "export", "map", "grudges"] as SideTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-shrink-0 px-3 py-2 text-[10px] font-display font-semibold uppercase tracking-wide whitespace-nowrap transition-colors ${
                  activeTab === tab
                    ? "bg-amber-500/10 text-ember-glow border-b-2 border-amber-400"
                    : "text-slate-500 hover:text-amber-200 border-b-2 border-transparent"
                }`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>

          <div className="panel-scroll flex-1 overflow-y-auto p-3">
            {activeTab === "animations" && <AnimationPanel />}
            {activeTab === "meshes"     && <MeshPanel />}
            {activeTab === "edit"       && <EditPanel />}
            {activeTab === "body"       && <BodyPanel />}
            {activeTab === "controls"   && <ControlsPanel />}
            {activeTab === "weapons"    && <WeaponPanel />}
            {activeTab === "harvest"    && <HarvestPanel />}
            {activeTab === "skills"     && <SkillPanel />}
            {activeTab === "forge"      && <SkillForgePanel />}
            {activeTab === "export"     && <ExportPanel />}
            {activeTab === "map"        && (
              <div className="flex flex-col gap-3">
                <div className="text-[11px] text-slate-400 leading-relaxed">
                  Visual editor for the Bip001 ↔ Mixamo bone name mapping used during animation retargeting.
                </div>

                <div className="bg-slate-800 rounded-lg p-3 flex flex-col gap-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Pairs mapped</span>
                    <span className="font-mono text-amber-300">{mappedCount} / {BIP001_ORDERED.length}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Unmapped Bip001</span>
                    <span className={`font-mono ${BIP001_ORDERED.length - mappedCount > 0 ? "text-red-400" : "text-green-400"}`}>
                      {BIP001_ORDERED.length - mappedCount}
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => setShowBoneMapEditor(true)}
                  className="w-full py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-colors"
                >
                  Open Bone Map Editor
                </button>

                <div className="text-[10px] text-slate-600 leading-relaxed">
                  Tip: Click a Bip001 bone (left), then its Mixamo match (right) to draw a connection. Right-click to unmap. Changes retarget the current animation immediately.
                </div>

                <div className="mt-1 flex flex-col gap-0.5">
                  {BIP001_ORDERED.map((bip) => {
                    const mix = boneMap[bip];
                    return (
                      <div key={bip} className="flex justify-between text-[10px] px-1">
                        <span className="text-slate-400 font-mono truncate max-w-[100px]">{bip.replace("Bip001_", "")}</span>
                        <span className={`font-mono truncate max-w-[110px] ${mix ? "text-indigo-300" : "text-slate-700"}`}>
                          {mix ? mix.replace("mixamorig", "") : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {activeTab === "grudges"   && <HeavyClipBrowser />}
          </div>
        </aside>
      </div>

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
