import type { ReactNode } from "react";
import { PanelLeft, PanelRight } from "lucide-react";
import { HierarchyPanel } from "./HierarchyPanel";
import { InspectorPanel } from "./InspectorPanel";
import { useEditorStore } from "../../hooks/useEditorStore";

interface EditorLayoutProps {
  scene: ReactNode;
}

export function EditorLayout({ scene }: EditorLayoutProps) {
  const leftOpen = useEditorStore((s) => s.leftOpen);
  const rightOpen = useEditorStore((s) => s.rightOpen);
  const toggleLeft = useEditorStore((s) => s.toggleLeft);
  const toggleRight = useEditorStore((s) => s.toggleRight);

  return (
    <div className="flex flex-1 min-h-0 relative">
      {/* Left hierarchy */}
      <aside
        className={`flex-shrink-0 rpg-panel border-r border-amber-500/25 flex flex-col min-h-0 transition-[width] duration-200 overflow-hidden ${
          leftOpen ? "w-56" : "w-0"
        }`}
      >
        {leftOpen && <HierarchyPanel />}
      </aside>

      {!leftOpen && (
        <button
          onClick={toggleLeft}
          title="Show hierarchy"
          className="absolute left-0 top-1/2 -translate-y-1/2 z-20 p-1 rounded-r-md bg-slate-900/90 border border-amber-500/25 text-amber-200/70 hover:text-amber-100"
        >
          <PanelLeft className="w-4 h-4" />
        </button>
      )}

      {/* Center viewport */}
      <main className="flex-1 min-w-0 relative">{scene}</main>

      {/* Right inspector */}
      <aside
        className={`flex-shrink-0 rpg-panel border-l border-amber-500/25 flex flex-col min-h-0 transition-[width] duration-200 overflow-hidden ${
          rightOpen ? "w-72" : "w-0"
        }`}
      >
        {rightOpen && <InspectorPanel />}
      </aside>

      {!rightOpen && (
        <button
          onClick={toggleRight}
          title="Show inspector"
          className="absolute right-0 top-1/2 -translate-y-1/2 z-20 p-1 rounded-l-md bg-slate-900/90 border border-amber-500/25 text-amber-200/70 hover:text-amber-100"
        >
          <PanelRight className="w-4 h-4" />
        </button>
      )}

      {/* Panel collapse toggles (when open) */}
      {leftOpen && (
        <button
          onClick={toggleLeft}
          title="Hide hierarchy"
          className="absolute left-[13.5rem] top-2 z-20 p-0.5 rounded bg-slate-900/80 border border-amber-500/20 text-slate-500 hover:text-amber-200"
        >
          <PanelLeft className="w-3.5 h-3.5" />
        </button>
      )}
      {rightOpen && (
        <button
          onClick={toggleRight}
          title="Hide inspector"
          className="absolute right-[17.5rem] top-2 z-20 p-0.5 rounded bg-slate-900/80 border border-amber-500/20 text-slate-500 hover:text-amber-200"
        >
          <PanelRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}