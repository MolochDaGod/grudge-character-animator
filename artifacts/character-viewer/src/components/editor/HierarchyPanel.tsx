import { useMemo, useState } from "react";
import { Box, Bone, Link2, Search } from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { useEditorStore } from "../../hooks/useEditorStore";
import { SkeletonTree } from "../viewer/SkeletonTree";
import { WEAPON_REGISTRY } from "../../types/weapons";
import { RACE_MESH_CATALOG } from "../../types/meshCatalog";
import type { BoneNode } from "../../types/boneTree";

const HIDDEN_MESH_CATEGORIES = new Set(["Weapons", "Shields"]);

function MeshHierarchy() {
  const meshNames = useCharacterStore((s) => s.meshNames);
  const hiddenMeshes = useCharacterStore((s) => s.hiddenMeshes);
  const selectedRace = useCharacterStore((s) => s.selectedRace);
  const selection = useEditorStore((s) => s.selection);
  const select = useEditorStore((s) => s.select);
  const [search, setSearch] = useState("");

  const available = useMemo(() => new Set(meshNames), [meshNames]);
  const catalog = useMemo(
    () => RACE_MESH_CATALOG[selectedRace.id] ?? [],
    [selectedRace.id],
  );
  const q = search.trim().toLowerCase();

  return (
    <div className="flex flex-col gap-2 min-h-0">
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter meshes…"
          className="w-full text-[10px] bg-slate-900/80 border border-amber-500/20 rounded pl-7 pr-2 py-1.5
            text-slate-200 placeholder-slate-600 focus:outline-none focus:border-amber-400/60"
        />
      </div>
      <div className="panel-scroll flex-1 overflow-y-auto flex flex-col gap-1">
        {catalog.map((cat) => {
          if (HIDDEN_MESH_CATEGORIES.has(cat.label)) return null;
          const meshes = cat.meshes.filter((m) => available.has(m.id));
          if (meshes.length === 0) return null;
          const filtered = q
            ? meshes.filter((m) => m.id.toLowerCase().includes(q) || m.label.toLowerCase().includes(q))
            : meshes;
          if (filtered.length === 0) return null;
          return (
            <div key={cat.label} className="mb-1">
              <div className="flex items-center gap-1.5 px-1 py-0.5">
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: cat.color }} />
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {cat.label}
                </span>
                <span className="text-[9px] text-slate-600 ml-auto">{filtered.length}</span>
              </div>
              {filtered.map((mesh) => {
                const selected = selection.kind === "mesh" && selection.id === mesh.id;
                const visible = !hiddenMeshes.has(mesh.id);
                return (
                  <button
                    key={mesh.id}
                    onClick={() => select({ kind: "mesh", id: mesh.id })}
                    className={`w-full text-left flex items-center gap-1.5 pl-4 pr-1 py-0.5 rounded text-[10px] font-mono transition-colors ${
                      selected
                        ? "bg-amber-500/20 text-amber-100"
                        : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ background: visible ? cat.color : "#475569" }}
                    />
                    <span className="truncate">{mesh.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
        {meshNames.length === 0 && (
          <div className="text-[10px] text-slate-600 italic text-center py-4">Meshes load with the model.</div>
        )}
      </div>
    </div>
  );
}

function AttachmentsHierarchy() {
  const activeWeapon = useCharacterStore((s) => s.activeStandaloneWeapon);
  const selection = useEditorStore((s) => s.selection);
  const select = useEditorStore((s) => s.select);

  const weapon = activeWeapon ? WEAPON_REGISTRY.find((w) => w.id === activeWeapon) : null;

  const items = [
    { id: "r-hand", label: "Bip001 R Hand", sub: "Primary grip" },
    { id: "l-hand", label: "Bip001 L Hand", sub: "Off-hand / 2H" },
    { id: "quiver", label: "Quiver socket", sub: "Stowed ranged" },
    ...(weapon
      ? [{ id: `weapon:${weapon.id}`, label: weapon.label, sub: `${weapon.type} · ${weapon.hands}H` }]
      : []),
    { id: "grimoire", label: "Grimoire (tome)", sub: "Cast prop · L Hand" },
  ];

  return (
    <div className="flex flex-col gap-1 panel-scroll overflow-y-auto">
      {items.map((item) => {
        const selected = selection.kind === "attachment" && selection.id === item.id;
        return (
          <button
            key={item.id}
            onClick={() => select({ kind: "attachment", id: item.id })}
            className={`text-left rounded px-2 py-1.5 border transition-colors ${
              selected
                ? "border-amber-400/50 bg-amber-500/10"
                : "border-transparent hover:bg-slate-800/50"
            }`}
          >
            <div className="text-[10px] font-mono text-amber-100/90">{item.label}</div>
            <div className="text-[9px] text-slate-500">{item.sub}</div>
          </button>
        );
      })}
    </div>
  );
}

const TAB_META: { id: "meshes" | "bones" | "attachments"; icon: typeof Bone; label: string }[] = [
  { id: "bones", icon: Bone, label: "Bones" },
  { id: "meshes", icon: Box, label: "Meshes" },
  { id: "attachments", icon: Link2, label: "Attach" },
];

export function HierarchyPanel() {
  const tab = useEditorStore((s) => s.hierarchyTab);
  const setTab = useEditorStore((s) => s.setHierarchyTab);
  const boneTree = useCharacterStore((s) => s.boneTree);
  const select = useEditorStore((s) => s.select);
  const selection = useEditorStore((s) => s.selection);

  const onBoneSelect = (name: string) => select({ kind: "bone", name });

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex-shrink-0 px-2 pt-2 pb-1">
        <div className="text-[9px] font-display uppercase tracking-[0.28em] text-amber-200/50 mb-1.5">
          Hierarchy
        </div>
        <div className="flex gap-0.5 border-b border-amber-500/15 pb-1">
          {TAB_META.map(({ id, icon: Icon, label }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 flex items-center justify-center gap-1 py-1 rounded text-[9px] font-semibold uppercase tracking-wide transition-colors ${
                tab === id
                  ? "bg-amber-500/15 text-amber-200"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              <Icon className="w-3 h-3" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 px-2 pb-2">
        {tab === "meshes" && <MeshHierarchy />}
        {tab === "attachments" && <AttachmentsHierarchy />}
        {tab === "bones" && (
          <div className="flex flex-col h-full min-h-0">
            <SkeletonTree
              selectedBone={selection.kind === "bone" ? selection.name : null}
              onSelectBone={onBoneSelect}
            />
          </div>
        )}
      </div>

      {boneTree && tab === "bones" && (
        <div className="flex-shrink-0 px-2 py-1.5 border-t border-amber-500/10 text-[9px] text-slate-600">
          {countBones(boneTree)} bones · Bip001
        </div>
      )}
    </div>
  );
}

function countBones(node: BoneNode): number {
  return 1 + node.children.reduce((n, c) => n + countBones(c), 0);
}