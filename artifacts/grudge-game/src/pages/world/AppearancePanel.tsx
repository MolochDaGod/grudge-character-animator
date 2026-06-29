import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  RotateCcw,
  Shirt,
  Sparkles,
} from "lucide-react";
import {
  getHeadProfile,
  HEAD_KIND_LABELS,
  pickInclusiveMeshDefaults,
  type HeadKind,
} from "@workspace/character-kit";
import {
  categoryForMesh,
  MESH_CATEGORY_LABEL,
  MESH_CATEGORY_ORDER,
  useAppearanceStore,
  type MeshCategoryId,
} from "./appearanceStore";

const HEAD_KIND_ORDER: HeadKind[] = ["bare", "partial", "helm"];

function meshLabel(name: string): string {
  const parts = name.split("_");
  const trimmed = parts.length > 1 ? parts.slice(1) : parts;
  return trimmed.join(" ").replace(/\s+/g, " ").trim() || name;
}

export function AppearancePanel() {
  const liveMeshes = useAppearanceStore((s) => s.liveMeshes);
  const raceId = useAppearanceStore((s) => s.raceId);
  const active = useAppearanceStore((s) => s.activeCustomization);
  const overrides = useAppearanceStore((s) => s.meshOverrides);
  const setMeshOverride = useAppearanceStore((s) => s.setMeshOverride);
  const soloMesh = useAppearanceStore((s) => s.soloMesh);
  const applyInclusiveDefaults = useAppearanceStore((s) => s.applyInclusiveDefaults);
  const resetAppearance = useAppearanceStore((s) => s.resetAppearance);

  const [open, setOpen] = useState(false);

  const inclusiveDefaults = useMemo(
    () => (raceId ? pickInclusiveMeshDefaults(raceId) : null),
    [raceId],
  );

  const grouped = useMemo(() => {
    const byCat = new Map<MeshCategoryId, typeof liveMeshes>();
    for (const m of liveMeshes) {
      const cat = categoryForMesh(m.name);
      const list = byCat.get(cat) ?? [];
      list.push(m);
      byCat.set(cat, list);
    }
    return MESH_CATEGORY_ORDER.filter((c) => byCat.has(c)).map((c) => ({
      id: c,
      label: MESH_CATEGORY_LABEL[c],
      meshes: byCat.get(c)!,
    }));
  }, [liveMeshes]);

  const overrideCount = Object.keys(overrides).length;
  const visibleCount = liveMeshes.filter((m) => m.visible).length;
  const canApplyInclusive =
    !!raceId &&
    !!inclusiveDefaults &&
    (inclusiveDefaults.headMeshId != null || inclusiveDefaults.bodyMeshId != null);

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-semibold uppercase tracking-widest text-white/60 hover:text-white/90"
      >
        <span className="flex items-center gap-1.5">
          <Shirt className="h-3.5 w-3.5 text-emerald-300" />
          Appearance
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5" />
        )}
      </button>

      {open && (
        <div className="space-y-2 px-3 pb-3">
          <div className="flex items-center justify-between text-[10px] text-white/45">
            <span>
              {liveMeshes.length === 0
                ? "Loading character…"
                : `${visibleCount}/${liveMeshes.length} parts shown`}
            </span>
            {overrideCount > 0 && (
              <button
                type="button"
                onClick={resetAppearance}
                className="flex items-center gap-1 rounded border border-white/15 bg-black/40 px-1.5 py-0.5 font-semibold text-white/60 hover:bg-white/15 hover:text-white/90"
              >
                <RotateCcw className="h-3 w-3" />
                Reset ({overrideCount})
              </button>
            )}
          </div>

          {(active?.head || active?.body) && (
            <div className="text-[10px] leading-snug text-white/45">
              {active.head && (
                <span className="block">
                  Head: <span className="text-white/75">{active.head.label}</span>
                  {active.head.faceCapable ? (
                    <span className="text-emerald-400/90"> · face-ready</span>
                  ) : (
                    <span> · helm (no face pass)</span>
                  )}
                </span>
              )}
              {active.body && (
                <span className="block">
                  Body: <span className="text-white/75">{active.body.label}</span>
                  {active.body.skinExposed && (
                    <span className="text-amber-400/90"> · skin showing</span>
                  )}
                </span>
              )}
            </div>
          )}

          {canApplyInclusive && (
            <button
              type="button"
              onClick={applyInclusiveDefaults}
              className="flex w-full items-center justify-center gap-1.5 rounded border border-emerald-500/25 bg-emerald-950/40 px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-300/90 hover:bg-emerald-900/50"
            >
              <Sparkles className="h-3 w-3" />
              Inclusive defaults
            </button>
          )}

          {liveMeshes.length === 0 ? (
            <p className="text-[11px] leading-snug text-white/40">
              Mesh parts appear here once the character has loaded.
            </p>
          ) : (
            grouped.map((cat) => (
              <Category
                key={cat.id}
                id={cat.id}
                label={cat.label}
                meshes={cat.meshes}
                raceId={raceId}
                onToggle={(name, visible) => setMeshOverride(name, !visible)}
                onSolo={(name) =>
                  soloMesh(
                    name,
                    cat.meshes.map((m) => m.name),
                  )
                }
                soloable={cat.meshes.length > 1}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

function Category({
  id,
  label,
  meshes,
  raceId,
  onToggle,
  onSolo,
  soloable,
}: {
  id: MeshCategoryId;
  label: string;
  meshes: { name: string; visible: boolean }[];
  raceId: string | null;
  onToggle: (name: string, visible: boolean) => void;
  onSolo: (name: string) => void;
  soloable: boolean;
}) {
  const [open, setOpen] = useState(true);
  const shown = meshes.filter((m) => m.visible).length;
  const isHead = id === "head";

  const headGroups = useMemo(() => {
    if (!isHead || !raceId) return null;
    const buckets: Record<HeadKind, typeof meshes> = { bare: [], partial: [], helm: [] };
    for (const mesh of meshes) {
      const profile = getHeadProfile(raceId, mesh.name);
      const kind = profile?.kind ?? "partial";
      buckets[kind].push(mesh);
    }
    return buckets;
  }, [isHead, meshes, raceId]);

  const renderMeshRow = (m: (typeof meshes)[number]) => {
    const headProfile = isHead && raceId ? getHeadProfile(raceId, m.name) : undefined;
    return (
      <div
        key={m.name}
        className="group flex items-center gap-1.5 rounded px-1 py-0.5 hover:bg-white/5"
      >
        <button
          type="button"
          onClick={() => onToggle(m.name, m.visible)}
          title={m.visible ? "Hide" : "Show"}
          className={
            "flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors " +
            (m.visible
              ? "text-emerald-300 hover:bg-white/10"
              : "text-white/30 hover:bg-white/10")
          }
        >
          {m.visible ? (
            <Eye className="h-3.5 w-3.5" />
          ) : (
            <EyeOff className="h-3.5 w-3.5" />
          )}
        </button>
        <span
          className={
            "min-w-0 flex-1 truncate text-[11px] " +
            (m.visible ? "text-white/80" : "text-white/35 line-through")
          }
        >
          {meshLabel(m.name)}
          {headProfile && (
            <span
              className={
                "ml-1 text-[9px] " +
                (headProfile.faceCapable ? "text-emerald-400/80" : "text-white/30")
              }
            >
              {headProfile.faceCapable ? "· face" : "· covered"}
            </span>
          )}
        </span>
        {soloable && (
          <button
            type="button"
            onClick={() => onSolo(m.name)}
            title="Show only this variant"
            className="shrink-0 rounded px-1 text-[9px] font-semibold uppercase tracking-wide text-white/30 opacity-0 transition-all hover:text-amber-300 group-hover:opacity-100"
          >
            only
          </button>
        )}
      </div>
    );
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between rounded px-1 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-amber-200/55 hover:bg-white/5"
      >
        <span>{label}</span>
        <span className="flex items-center gap-1 text-white/35">
          {shown}/{meshes.length}
          {open ? (
            <ChevronUp className="h-3 w-3" />
          ) : (
            <ChevronDown className="h-3 w-3" />
          )}
        </span>
      </button>

      {open && (
        <div className="mt-0.5 flex flex-col gap-0.5">
          {isHead && headGroups
            ? HEAD_KIND_ORDER.map((kind) => {
                const group = headGroups[kind];
                if (group.length === 0) return null;
                return (
                  <div key={kind}>
                    <div className="px-1 py-0.5 text-[9px] uppercase tracking-wider text-white/30">
                      {HEAD_KIND_LABELS[kind]}
                    </div>
                    {group.map(renderMeshRow)}
                  </div>
                );
              })
            : meshes.map(renderMeshRow)}
        </div>
      )}
    </div>
  );
}