import { useState } from "react";
import { Scene } from "../components/viewer/Scene";
import { AnimationPanel } from "../components/viewer/AnimationPanel";
import { MeshPanel } from "../components/viewer/MeshPanel";
import { ControlsPanel } from "../components/viewer/ControlsPanel";
import { StatusBar } from "../components/viewer/StatusBar";
import { useCharacterStore } from "../hooks/useCharacterStore";

const CHARACTER_URL = "/assets/BRB_Characters_1777004713413_1777103507371.fbx";

type SideTab = "animations" | "meshes" | "controls";

export function ViewerPage() {
  const [activeTab, setActiveTab] = useState<SideTab>("animations");
  const { isLoading } = useCharacterStore();

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-900 text-slate-100 overflow-hidden">
      <header className="flex items-center gap-3 px-4 py-2.5 bg-slate-900 border-b border-slate-700/50 flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 bg-gradient-to-br from-amber-500 to-orange-600 rounded flex items-center justify-center text-black font-bold text-xs">B</div>
          <span className="font-bold text-slate-100 tracking-wide text-sm">Barbarian — Character Viewer</span>
        </div>
        <div className="h-4 w-px bg-slate-700" />
        <span className="text-xs text-slate-500">Mixamo FBX Retargeting · R3F · Three.js</span>
        {isLoading && (
          <span className="ml-auto text-xs text-amber-400 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse inline-block" />
            Loading model...
          </span>
        )}
      </header>

      <div className="flex flex-1 min-h-0">
        <main className="flex-1 min-w-0 relative">
          <Scene modelUrl={CHARACTER_URL} />
        </main>

        <aside className="w-64 flex-shrink-0 bg-slate-900 border-l border-slate-700/50 flex flex-col min-h-0">
          <div className="flex border-b border-slate-700/50 flex-shrink-0">
            {(["animations", "meshes", "controls"] as SideTab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`flex-1 py-2 text-xs font-semibold uppercase tracking-wide transition-colors ${
                  activeTab === tab
                    ? "bg-slate-800 text-amber-400 border-b-2 border-amber-400"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {tab === "animations" ? "Anims" : tab === "meshes" ? "Meshes" : "View"}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-hidden p-3">
            {activeTab === "animations" && <AnimationPanel />}
            {activeTab === "meshes" && <MeshPanel />}
            {activeTab === "controls" && <ControlsPanel />}
          </div>
        </aside>
      </div>

      <StatusBar />
    </div>
  );
}
