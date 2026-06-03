import { useState } from "react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { MeshEditToolbar } from "./MeshPanel";

/**
 * Dedicated, always-visible home for the transform gizmo. The Edit/Save toolbar
 * used to live only inside the Meshes tab, so it was easy to miss. This tab
 * surfaces it on its own and lists EVERY loaded mesh — body parts, weapons,
 * shields and props — so any of them can be selected and re-angled.
 */
export function EditPanel() {
  const {
    editMode,
    meshNames,
    hiddenMeshes,
    selectedEditMesh,
    setSelectedEditMesh,
    meshTransforms,
  } = useCharacterStore();

  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const sorted = [...meshNames].sort((a, b) => a.localeCompare(b));
  const filtered = q ? sorted.filter((n) => n.toLowerCase().includes(q)) : sorted;

  return (
    <div className="flex flex-col gap-2 h-full min-h-0">
      <MeshEditToolbar />

      {!editMode ? (
        <p className="text-[11px] text-slate-500 leading-relaxed px-1">
          Press <span className="text-amber-300 font-semibold">Edit</span> above to start
          moving, rotating &amp; scaling meshes. Then click any mesh in the 3D view — or
          pick one from the list — and drag the gizmo. Save keeps your tweaks for this race.
        </p>
      ) : (
        <div className="flex flex-col gap-2 flex-1 min-h-0">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter meshes…"
            className="w-full text-xs bg-slate-800 border border-slate-600 text-slate-200 rounded px-2 py-1
                       focus:outline-none focus:border-amber-400"
          />
          <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
            <span>{filtered.length} of {meshNames.length} meshes</span>
            {Object.keys(meshTransforms).length > 0 && (
              <span className="text-amber-400">● = edited</span>
            )}
          </div>
          <div className="flex-1 overflow-y-auto min-h-0 flex flex-col gap-0.5 pr-1">
            {filtered.map((name) => {
              const isSelected = selectedEditMesh === name;
              const isEdited = !!meshTransforms[name];
              const isHidden = hiddenMeshes.has(name);
              return (
                <button
                  key={name}
                  onClick={() => { if (!isHidden) setSelectedEditMesh(name); }}
                  disabled={isHidden}
                  title={isHidden ? `${name} (hidden — unhide it in the Meshes tab to edit)` : name}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded text-[11px] text-left transition-colors ${
                    isHidden
                      ? "bg-slate-900/40 text-slate-600 cursor-not-allowed"
                      : isSelected
                      ? "bg-amber-500 text-black font-semibold"
                      : "bg-slate-800/60 text-slate-300 hover:bg-slate-700 hover:text-white"
                  }`}
                >
                  <span className="flex-1 truncate font-mono">{name}</span>
                  {isHidden && (
                    <span className="text-[9px] text-slate-600">
                      hidden
                    </span>
                  )}
                  {isEdited && (
                    <span className={isSelected ? "text-black" : "text-amber-400"}>●</span>
                  )}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="text-[11px] text-slate-600 italic px-1 pt-2">
                No meshes match “{query}”.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
