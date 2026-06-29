import { useMemo, useState } from "react";
import {
  getHeadProfile,
  HEAD_KIND_LABELS,
  resolveActiveCustomization,
  type HeadKind,
} from "@workspace/character-kit";
import { useCharacterStore, MATERIAL_KINDS } from "../../hooks/useCharacterStore";
import { RACE_MESH_CATALOG, BRB_MESH_CATALOG } from "../../types/meshCatalog";
import type { MeshCategory } from "../../types/meshCatalog";

// Weapons + off-hand (shields) are managed in the Weapons tab — keep them out of
// the Meshes tab so there's a single, unambiguous place to equip them.
const HIDDEN_MESH_CATEGORIES = new Set(["Weapons", "Shields"]);

const HEAD_KIND_ORDER: HeadKind[] = ["bare", "partial", "helm"];

function CategoryRow({
  cat,
  availableMeshIds,
  raceId,
}: {
  cat: MeshCategory;
  availableMeshIds: Set<string>;
  raceId: string;
}) {
  const {
    hiddenMeshes, soloMesh, toggleMesh,
    editMode, selectedEditMesh, setSelectedEditMesh, meshTransforms,
  } = useCharacterStore();
  const [open, setOpen] = useState(true);
  const isHeadCategory = cat.label === "Head / Helm";

  const knownMeshes = cat.meshes.filter((m) => availableMeshIds.has(m.id));
  if (knownMeshes.length === 0) return null;

  const visibleCount = knownMeshes.filter((m) => !hiddenMeshes.has(m.id)).length;

  const headGroups = useMemo(() => {
    if (!isHeadCategory) return null;
    const buckets: Record<HeadKind, typeof knownMeshes> = { bare: [], partial: [], helm: [] };
    for (const mesh of knownMeshes) {
      const profile = getHeadProfile(raceId, mesh.id);
      const kind = profile?.kind ?? "partial";
      buckets[kind].push(mesh);
    }
    return buckets;
  }, [isHeadCategory, knownMeshes, raceId]);

  const renderMeshRow = (mesh: (typeof knownMeshes)[number]) => {
    const visible = !hiddenMeshes.has(mesh.id);
    const headProfile = isHeadCategory ? getHeadProfile(raceId, mesh.id) : undefined;
    return (
      <div
        key={mesh.id}
        className="flex items-center gap-2 px-1 py-0.5 rounded hover:bg-slate-800/50 group"
      >
        <button
          onClick={() => toggleMesh(mesh.id)}
          title={visible ? "Hide" : "Show"}
          className={`w-4 h-4 rounded flex-shrink-0 border flex items-center justify-center transition-colors ${
            visible ? "border-transparent" : "border-slate-600 bg-transparent"
          }`}
          style={visible ? { background: cat.color } : {}}
        >
          {visible && (
            <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 10 10">
              <path d="M1.5 5l2.5 2.5 4.5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
        {editMode ? (
          <button
            onClick={() => setSelectedEditMesh(mesh.id)}
            className={`text-xs flex-1 truncate text-left rounded px-1 transition-colors ${
              selectedEditMesh === mesh.id
                ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/50"
                : visible
                  ? "text-slate-200 hover:text-amber-300"
                  : "text-slate-600 line-through hover:text-amber-300"
            }`}
          >
            {mesh.label}
            {meshTransforms[mesh.id] && <span className="ml-1 text-amber-400">●</span>}
          </button>
        ) : (
          <span className={`text-xs flex-1 truncate transition-colors ${
            visible ? "text-slate-200" : "text-slate-600 line-through"
          }`}>
            {mesh.label}
            {headProfile && (
              <span className={`ml-1 text-[9px] ${headProfile.faceCapable ? "text-emerald-500/90" : "text-slate-500"}`}>
                {headProfile.faceCapable ? "· face" : "· covered"}
              </span>
            )}
          </span>
        )}
        {cat.radio && (
          <button
            onClick={() => soloMesh(mesh.id, knownMeshes.map((m) => m.id))}
            title="Show only this"
            className="opacity-0 group-hover:opacity-100 text-[10px] text-slate-500 hover:text-amber-400 transition-all px-1"
          >
            only
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="mb-1">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-2 py-1 rounded hover:bg-slate-800 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: cat.color }} />
          <span className="text-xs font-semibold text-slate-300">{cat.label}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-500">{visibleCount}/{knownMeshes.length}</span>
          <span className="text-slate-600 text-xs">{open ? "▾" : "▸"}</span>
        </div>
      </button>

      {open && (
        <div className="ml-4 flex flex-col gap-0.5 mt-0.5">
          {isHeadCategory && headGroups
            ? HEAD_KIND_ORDER.map((kind) => {
                const group = headGroups[kind];
                if (group.length === 0) return null;
                return (
                  <div key={kind} className="mb-1">
                    <div className="text-[9px] uppercase tracking-wider text-slate-500 px-1 py-0.5">
                      {HEAD_KIND_LABELS[kind]}
                    </div>
                    {group.map(renderMeshRow)}
                  </div>
                );
              })
            : knownMeshes.map(renderMeshRow)}
        </div>
      )}
    </div>
  );
}

export function MeshEditToolbar() {
  const {
    editMode, toggleEditMode,
    gizmoMode, setGizmoMode,
    selectedEditMesh,
    meshTransforms, resetMeshTransform, resetAllMeshTransforms,
    meshMaterials, setMeshMaterial,
    hasUnsavedEdits, saveMeshTransforms,
  } = useCharacterStore();

  const editedCount = Object.keys(meshTransforms).length;
  const selectedEdited = !!(selectedEditMesh && meshTransforms[selectedEditMesh]);

  return (
    <div className="mb-2 rounded-lg border border-slate-700/60 bg-slate-800/40 p-2 flex flex-col gap-2">
      <div className="flex gap-2">
        <button
          onClick={toggleEditMode}
          className={`flex-1 py-1.5 rounded text-xs font-semibold transition-colors ${
            editMode
              ? "bg-amber-600 text-white hover:bg-amber-500"
              : "bg-slate-700 text-slate-300 hover:text-white"
          }`}
        >
          {editMode ? "Editing…" : "Edit"}
        </button>
        <button
          onClick={saveMeshTransforms}
          disabled={!hasUnsavedEdits}
          className={`flex-1 py-1.5 rounded text-xs font-semibold transition-colors ${
            hasUnsavedEdits
              ? "bg-emerald-600 text-white hover:bg-emerald-500"
              : "bg-slate-700 text-slate-500 cursor-not-allowed"
          }`}
        >
          {hasUnsavedEdits ? "Save" : "Saved"}
        </button>
      </div>

      {editMode && (
        <>
          <div className="grid grid-cols-3 gap-1.5">
            {(["translate", "rotate", "scale"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setGizmoMode(m)}
                className={`py-1 rounded text-[11px] font-medium capitalize transition-colors ${
                  gizmoMode === m
                    ? "bg-amber-600 text-white"
                    : "bg-slate-700 text-slate-400 hover:text-white"
                }`}
              >
                {m === "translate" ? "Move" : m}
              </button>
            ))}
          </div>

          <div className="text-[10px] text-slate-400 leading-tight">
            {selectedEditMesh ? (
              <>
                Editing{" "}
                <span className="text-amber-300 font-mono break-all">{selectedEditMesh}</span>.
                Drag the gizmo, or pick another mesh.
              </>
            ) : (
              <>Click a mesh in the viewport or the list below to select it.</>
            )}
          </div>

          <div className="flex flex-col gap-1">
            <div className="text-[10px] text-slate-500 uppercase tracking-wide">Material</div>
            <div className="grid grid-cols-3 gap-1.5">
              {MATERIAL_KINDS.map((k) => {
                const active = !!(selectedEditMesh && meshMaterials[selectedEditMesh] === k);
                return (
                  <button
                    key={k}
                    onClick={() => selectedEditMesh && setMeshMaterial(selectedEditMesh, k)}
                    disabled={!selectedEditMesh}
                    className={`py-1 rounded text-[11px] font-medium capitalize transition-colors ${
                      !selectedEditMesh
                        ? "bg-slate-800 text-slate-600 cursor-not-allowed"
                        : active
                          ? "bg-sky-600 text-white"
                          : "bg-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {k}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => selectedEditMesh && resetMeshTransform(selectedEditMesh)}
              disabled={!selectedEdited}
              className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors ${
                selectedEdited
                  ? "bg-slate-700 text-slate-300 hover:text-white"
                  : "bg-slate-800 text-slate-600 cursor-not-allowed"
              }`}
            >
              Reset This
            </button>
            <button
              onClick={resetAllMeshTransforms}
              disabled={editedCount === 0}
              className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors ${
                editedCount > 0
                  ? "bg-slate-700 text-slate-300 hover:text-white"
                  : "bg-slate-800 text-slate-600 cursor-not-allowed"
              }`}
            >
              Reset All ({editedCount})
            </button>
          </div>

          <div className="text-[10px] text-slate-600 leading-tight">
            Edits adjust a mesh's placement, rotation &amp; scale only — never the
            geometry, so they're fully reversible. Static props (weapons, shields)
            adjust cleanly; nudging skinned body parts can show seams while
            animating. Save stores them for this race.
          </div>
        </>
      )}
    </div>
  );
}

export function MeshPanel() {
  const { meshNames, selectedRace, hiddenMeshes } = useCharacterStore();
  const meshSet = new Set(meshNames);
  const active = useMemo(
    () => resolveActiveCustomization(selectedRace.id, meshNames, hiddenMeshes),
    [selectedRace.id, meshNames, hiddenMeshes],
  );
  const catalog = RACE_MESH_CATALOG[selectedRace.id] ?? BRB_MESH_CATALOG;
  // catalogIds spans the FULL catalog (incl. weapons/shields) so those meshes
  // never leak into the "Other" bucket once we hide their categories below.
  const catalogIds = new Set(catalog.flatMap((c) => c.meshes.map((m) => m.id)));
  const displayCatalog = catalog.filter((c) => !HIDDEN_MESH_CATEGORIES.has(c.label));
  const uncategorized = meshNames.filter((n) => !catalogIds.has(n));
  const visibleTotal = meshNames.filter((n) => !hiddenMeshes.has(n)).length;

  if (meshNames.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-slate-600 text-xs italic">
        Loading model…
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <MeshEditToolbar />
      <div className="flex items-center justify-between mb-1 px-1">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Meshes</span>
        <span className="text-xs text-slate-500">{visibleTotal}/{meshNames.length} visible</span>
      </div>
      {(active.head || active.body) && (
        <div className="mb-2 px-1 text-[10px] text-slate-500 leading-snug">
          {active.head && (
            <span className="block">
              Head: <span className="text-slate-300">{active.head.label}</span>
              {active.head.faceCapable
                ? <span className="text-emerald-500/90"> · face-ready</span>
                : <span> · helm (no face pass)</span>}
            </span>
          )}
          {active.body && (
            <span className="block">
              Body: <span className="text-slate-300">{active.body.label}</span>
              {active.body.skinExposed && <span className="text-amber-500/90"> · skin showing</span>}
            </span>
          )}
        </div>
      )}
      <div className="flex-1 overflow-y-auto min-h-0 pr-1">
        {displayCatalog.map((cat) => (
          <CategoryRow key={cat.label} cat={cat} availableMeshIds={meshSet} raceId={selectedRace.id} />
        ))}
        {uncategorized.length > 0 && (
          <CategoryRow
            cat={{ label: "Other", color: "#6b7280", meshes: uncategorized.map((id) => ({ id, label: id })) }}
            availableMeshIds={meshSet}
            raceId={selectedRace.id}
          />
        )}
      </div>
    </div>
  );
}
