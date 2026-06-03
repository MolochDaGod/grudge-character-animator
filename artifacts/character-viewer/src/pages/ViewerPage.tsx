import { useState } from "react";
import { Scene } from "../components/viewer/Scene";
import { AnimationPanel } from "../components/viewer/AnimationPanel";
import { MeshPanel } from "../components/viewer/MeshPanel";
import { EditPanel } from "../components/viewer/EditPanel";
import { ControlsPanel } from "../components/viewer/ControlsPanel";
import { ExportPanel } from "../components/viewer/ExportPanel";
import { WeaponPanel } from "../components/viewer/WeaponPanel";
import { BodyPanel } from "../components/viewer/BodyPanel";
import { StatusBar } from "../components/viewer/StatusBar";
import { BoneMapEditor } from "../components/viewer/BoneMapEditor";
import { EmoteBar } from "../components/viewer/EmoteBar";
import { StanceBar } from "../components/viewer/StanceBar";
import { useEmoteHotkeys } from "../hooks/useEmoteHotkeys";
import { useCharacterStore } from "../hooks/useCharacterStore";
import { RACES } from "../types/races";
import { BIP001_ORDERED } from "../types/boneMap";

type SideTab = "animations" | "meshes" | "edit" | "body" | "controls" | "weapons" | "export" | "map";

const TAB_LABELS: Record<SideTab, string> = {
  animations: "Anims",
  meshes:     "Meshes",
  edit:       "Edit",
  body:       "Body",
  controls:   "View",
  weapons:    "Wpns",
  export:     "Export",
  map:        "Map",
};

export function ViewerPage() {
  const [activeTab, setActiveTab] = useState<SideTab>("animations");
  useEmoteHotkeys();
  const {
    isLoading,
    selectedRace,
    setSelectedRace,
    selectedTextureUrl,
    setSelectedTextureUrl,
    boneMap,
    showBoneMapEditor,
    setShowBoneMapEditor,
  } = useCharacterStore();

  const variants = selectedRace.textureVariants ?? [];
  const mappedCount = Object.keys(boneMap).length;

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-900 text-slate-100 overflow-hidden">
      <header className="flex items-center gap-3 px-4 py-2 bg-slate-900 border-b border-slate-700/50 flex-shrink-0">
        {/* Brand */}
        <div className="flex items-center gap-2 flex-shrink-0">
          <div
            className="w-6 h-6 rounded flex items-center justify-center text-white font-bold text-xs"
            style={{ background: selectedRace.color }}
          >
            {selectedRace.abbr}
          </div>
          <span className="font-bold text-slate-100 tracking-wide text-sm whitespace-nowrap">
            {selectedRace.name} — Character Viewer
          </span>
        </div>

        <div className="h-4 w-px bg-slate-700 flex-shrink-0" />

        {/* Race selector */}
        <div className="flex items-center gap-1">
          {RACES.map((race) => (
            <button
              key={race.id}
              onClick={() => setSelectedRace(race)}
              title={race.name}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-all border ${
                selectedRace.id === race.id
                  ? "text-white border-transparent"
                  : "bg-slate-800/60 border-slate-700/40 text-slate-400 hover:text-slate-200 hover:border-slate-500"
              }`}
              style={
                selectedRace.id === race.id
                  ? { background: race.color, borderColor: race.color }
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
            <div className="h-4 w-px bg-slate-700 flex-shrink-0" />
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <span className="text-xs text-slate-500">Clothing:</span>
              <select
                value={selectedTextureUrl}
                onChange={(e) => setSelectedTextureUrl(e.target.value)}
                className="text-xs bg-slate-800 border border-slate-600 text-slate-200 rounded px-2 py-1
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

        {isLoading && (
          <span className="ml-auto text-xs text-amber-400 flex items-center gap-1.5 flex-shrink-0">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block" />
            Loading...
          </span>
        )}
      </header>

      <div className="flex flex-1 min-h-0">
        <main className="flex-1 min-w-0 relative">
          <Scene race={selectedRace} textureUrl={selectedTextureUrl} />
          <StanceBar />
          <EmoteBar />
        </main>

        <aside className="w-64 flex-shrink-0 bg-slate-900 border-l border-slate-700/50 flex flex-col min-h-0">
          <div className="flex border-b border-slate-700/50 flex-shrink-0">
            {(["animations", "meshes", "edit", "body", "controls", "weapons", "export", "map"] as SideTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 text-[10px] font-semibold uppercase tracking-wide transition-colors ${
                  activeTab === tab
                    ? "bg-slate-800 text-amber-400 border-b-2 border-amber-400"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {TAB_LABELS[tab]}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {activeTab === "animations" && <AnimationPanel />}
            {activeTab === "meshes"     && <MeshPanel />}
            {activeTab === "edit"       && <EditPanel />}
            {activeTab === "body"       && <BodyPanel />}
            {activeTab === "controls"   && <ControlsPanel />}
            {activeTab === "weapons"    && <WeaponPanel />}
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
          </div>
        </aside>
      </div>

      <StatusBar />
      {showBoneMapEditor && <BoneMapEditor />}
    </div>
  );
}
