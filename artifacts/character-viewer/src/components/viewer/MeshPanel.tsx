import { useCharacterStore } from "../../hooks/useCharacterStore";
import {
  MESH_CATEGORIES,
  ALL_MESHES,
  getMeshesByCategory,
  type MeshCategory,
  type MeshDef,
} from "../../types/meshes";

function CategoryRow({ catId }: { catId: MeshCategory }) {
  const catDef = MESH_CATEGORIES.find((c) => c.id === catId)!;
  const meshes = getMeshesByCategory(catId);
  const { hiddenMeshes, setMeshVisible } = useCharacterStore();

  const visibleMesh = meshes.find((m) => !hiddenMeshes.has(m.id));
  const noneVisible = !visibleMesh;

  function select(mesh: MeshDef) {
    if (catDef.single) {
      for (const m of meshes) {
        setMeshVisible(m.id, m.id === mesh.id);
      }
    } else {
      const isNowVisible = !hiddenMeshes.has(mesh.id);
      setMeshVisible(mesh.id, !isNowVisible);
    }
  }

  return (
    <div className="mb-3">
      <div className="flex items-center gap-1.5 mb-1.5">
        <span className="text-base leading-none">{catDef.icon}</span>
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
          {catDef.label}
        </span>
        {catDef.single && noneVisible && (
          <span className="ml-auto text-[10px] text-slate-600 italic">hidden</span>
        )}
      </div>

      <div className="flex flex-wrap gap-1">
        {catDef.single && (
          <button
            onClick={() => {
              for (const m of meshes) setMeshVisible(m.id, false);
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all border ${
              noneVisible
                ? "bg-slate-700 border-slate-500 text-slate-300"
                : "bg-slate-800/40 border-slate-700/20 text-slate-600 hover:border-slate-600"
            }`}
          >
            None
          </button>
        )}
        {meshes.map((m) => {
          const isVisible = !hiddenMeshes.has(m.id);
          return (
            <button
              key={m.id}
              onClick={() => select(m)}
              title={m.label}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-all border ${
                isVisible
                  ? "bg-emerald-800/60 border-emerald-600/50 text-emerald-200 shadow-sm shadow-emerald-900/40"
                  : "bg-slate-800/40 border-slate-700/20 text-slate-500 hover:bg-slate-700/40 hover:text-slate-400 hover:border-slate-600/40"
              }`}
            >
              {m.variant}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MeshPanel() {
  const { resetToDefault, hiddenMeshes } = useCharacterStore();
  const visibleCount = ALL_MESHES.filter((m) => !hiddenMeshes.has(m.id)).length;

  return (
    <div className="flex flex-col gap-0 h-full overflow-hidden">
      <div className="flex items-center justify-between mb-3">
        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
          Equipment
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-500">{visibleCount} visible</span>
          <button
            onClick={resetToDefault}
            className="text-[10px] px-2 py-0.5 rounded bg-slate-700/60 border border-slate-600/40 text-slate-400 hover:text-slate-200 hover:border-slate-500 transition-all"
          >
            Reset
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 pr-1">
        {MESH_CATEGORIES.map((cat) => (
          <CategoryRow key={cat.id} catId={cat.id} />
        ))}
      </div>

      <p className="text-[10px] text-slate-700 italic mt-2 pt-2 border-t border-slate-800">
        Click a variant to equip · Single-slot categories auto-swap
      </p>
    </div>
  );
}
