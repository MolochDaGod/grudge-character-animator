import { useCharacterStore } from "../../hooks/useCharacterStore";

export function MeshPanel() {
  const { meshNames, hiddenMeshes, toggleMesh } = useCharacterStore();

  if (meshNames.length === 0) {
    return (
      <div className="text-xs text-slate-500 italic px-1">
        Load a model to see mesh slots.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 h-full overflow-hidden">
      <div className="flex items-center justify-between">
        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Equipment / Meshes</div>
        <span className="text-xs text-slate-500">{meshNames.length} meshes</span>
      </div>
      <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-1 pr-1">
        {meshNames.map((name) => {
          const isVisible = !hiddenMeshes.has(name);
          return (
            <button
              key={name}
              onClick={() => toggleMesh(name)}
              className={`flex items-center gap-2 px-2 py-1.5 rounded text-xs font-medium transition-all text-left ${
                isVisible
                  ? "bg-emerald-900/40 text-emerald-300 border border-emerald-700/30 hover:bg-emerald-900/60"
                  : "bg-slate-800/50 text-slate-500 border border-slate-700/20 hover:bg-slate-700/50 line-through"
              }`}
            >
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${isVisible ? "bg-emerald-400" : "bg-slate-600"}`} />
              <span className="truncate" title={name}>{name}</span>
            </button>
          );
        })}
      </div>
      <p className="text-xs text-slate-600 italic">Click a mesh to show/hide it.</p>
    </div>
  );
}
