import { useRef, useState } from "react";
import {
  Upload,
  Download,
  Trash2,
  Check,
  RotateCw,
  Pickaxe,
  Loader2,
} from "lucide-react";
import { useCharacterStore } from "../../hooks/useCharacterStore";
import { assetUrl } from "../../config/assets";
import {
  HARVEST_LOADOUT,
  HARVEST_CYCLE_ORDER,
  BARE_HAND_TOOL,
  harvestToolById,
  loadoutNodesForTool,
  gatherClipForTool,
  type HarvestToolDef,
} from "../../types/harvestTools";
import {
  loadToolSourceAny,
  exportToolGlb,
  toolFormatFromName,
} from "../../utils/toolMesh";
import { harvestToolIcon, harvestNodeIcon } from "../selector/selectorIcons";

/** Trigger a browser download for a Blob under `filename`. */
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

type AssetStatus = {
  label: string;
  tone: "emerald" | "amber" | "slate";
};

/**
 * Harvest sidebar tab: switch into the Harvest stance and manage the 3D mesh for
 * every gathering tool. Each tool can be Equipped, have a custom mesh Uploaded
 * (.glb / .gltf / .fbx), and Converted — run through the project's standards
 * (flat toon material + hand-fit) and downloaded as a ready-to-ship .glb. Tools
 * with no pack mesh yet ("awaiting asset") become live the moment a mesh is
 * uploaded for them.
 */
export function HarvestPanel() {
  const stanceMode = useCharacterStore((s) => s.stanceMode);
  const setStanceMode = useCharacterStore((s) => s.setStanceMode);
  const activeHarvestTool = useCharacterStore((s) => s.activeHarvestTool);
  const setHarvestTool = useCharacterStore((s) => s.setHarvestTool);
  const cycleHarvestTool = useCharacterStore((s) => s.cycleHarvestTool);
  const harvestToolAssets = useCharacterStore((s) => s.harvestToolAssets);
  const setHarvestToolAsset = useCharacterStore((s) => s.setHarvestToolAsset);
  const markHarvestToolConverted = useCharacterStore(
    (s) => s.markHarvestToolConverted,
  );

  const activeId = activeHarvestTool ?? BARE_HAND_TOOL.id;
  const activeTool: HarvestToolDef = harvestToolById(activeId);
  const nodes = loadoutNodesForTool(activeTool.id);
  const inHarvest = stanceMode === "harvest";

  // Per-tool transient UI state for the convert action.
  const [busyTool, setBusyTool] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // One hidden file input, retargeted to whichever tool's "Upload" was clicked.
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadTargetRef = useRef<string | null>(null);

  const equip = (id: string) =>
    setHarvestTool(id === BARE_HAND_TOOL.id ? null : id);

  const openUpload = (toolId: string) => {
    setError(null);
    uploadTargetRef.current = toolId;
    fileInputRef.current?.click();
  };

  const onFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const toolId = uploadTargetRef.current;
    e.target.value = ""; // allow re-picking the same file
    if (!file || !toolId) return;
    const format = toolFormatFromName(file.name);
    if (!format) {
      setError(`Unsupported file "${file.name}" — use .glb, .gltf or .fbx`);
      return;
    }
    const url = URL.createObjectURL(file);
    setHarvestToolAsset(toolId, {
      name: file.name,
      url,
      format,
      converted: false,
    });
    // Auto-equip + enter Harvest so the upload is shown immediately.
    equip(toolId);
    if (!inHarvest) setStanceMode("harvest");
  };

  const convert = async (tool: HarvestToolDef) => {
    setError(null);
    const override = harvestToolAssets[tool.id];
    const source = override
      ? { url: override.url, format: override.format }
      : tool.model && !tool.awaitingAsset
        ? ({ url: assetUrl(`/assets/${tool.model}`), format: "glb" } as const)
        : null;
    if (!source) {
      setError("No source mesh to convert — upload one first.");
      return;
    }
    setBusyTool(tool.id);
    try {
      const root = await loadToolSourceAny(source.url, source.format);
      const blob = await exportToolGlb(root);
      const short = tool.id.replace(/^tool\./, "");
      downloadBlob(blob, `${short}.glb`);
      if (override) markHarvestToolConverted(tool.id);
    } catch (err) {
      console.warn("Tool convert failed:", err);
      setError(`Convert failed for ${tool.label} — see console.`);
    } finally {
      setBusyTool(null);
    }
  };

  const statusFor = (tool: HarvestToolDef, override?: { converted: boolean }): AssetStatus => {
    if (override) {
      return override.converted
        ? { label: "Converted", tone: "emerald" }
        : { label: "Uploaded", tone: "amber" };
    }
    if (tool.model && !tool.awaitingAsset) return { label: "Pack asset", tone: "emerald" };
    if (tool.id === BARE_HAND_TOOL.id) return { label: "No mesh needed", tone: "emerald" };
    return { label: "Awaiting asset", tone: "slate" };
  };

  const TONE: Record<AssetStatus["tone"], string> = {
    emerald: "bg-emerald-500/15 text-emerald-300/90",
    amber: "bg-amber-500/15 text-amber-300/90",
    slate: "bg-slate-600/20 text-slate-400",
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Hidden upload input shared by every tool row */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".glb,.gltf,.fbx,model/gltf-binary"
        className="hidden"
        onChange={onFilePicked}
      />

      {/* Stance enter / active banner */}
      {!inHarvest ? (
        <button
          onClick={() => setStanceMode("harvest")}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 py-2 text-xs font-bold text-black transition-colors hover:bg-amber-400"
        >
          <Pickaxe className="h-4 w-4" /> Enter Harvest Stance
        </button>
      ) : (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-300">
          <Check className="h-3.5 w-3.5 shrink-0" />
          Harvest stance active — weapon stowed,{" "}
          <span className="font-semibold text-emerald-200">{activeTool.label}</span> in hand.
        </div>
      )}

      {error && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 px-2.5 py-1.5 text-[10px] text-red-300">
          {error}
        </div>
      )}

      {/* Per-tool asset manager */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10px] font-display font-semibold uppercase tracking-wider text-amber-200/70">
            Harvest Assets
          </span>
          <button
            onClick={cycleHarvestTool}
            title="Cycle to next tool"
            className="flex items-center gap-1 rounded border border-amber-500/20 bg-slate-900/50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200/80 transition-colors hover:border-amber-400/50"
          >
            <RotateCw className="h-3 w-3" /> Cycle
          </button>
        </div>

        <div className="flex flex-col gap-1.5">
          {HARVEST_LOADOUT.map((tool) => {
            const ToolIcon = harvestToolIcon(tool.id);
            const override = harvestToolAssets[tool.id];
            const selected = tool.id === activeTool.id;
            const isBare = tool.id === BARE_HAND_TOOL.id;
            const status = statusFor(tool, override);
            const hasSource = Boolean(override) || (tool.model && !tool.awaitingAsset);
            const busy = busyTool === tool.id;

            return (
              <div
                key={tool.id}
                className={`rounded-lg border p-2 transition-colors ${
                  selected
                    ? "border-amber-400/70 bg-amber-500/10"
                    : "border-amber-500/15 bg-slate-900/40"
                }`}
              >
                <div className="flex items-center gap-2">
                  <ToolIcon className="h-5 w-5 shrink-0 text-amber-100" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[11px] font-display font-bold text-amber-100">
                      {tool.label}
                    </div>
                    <div className="truncate text-[9px] text-slate-500">
                      {override ? override.name : `${tool.type} · ${tool.socket}`}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[8px] uppercase tracking-wide ${TONE[status.tone]}`}
                  >
                    {status.label}
                  </span>
                </div>

                {/* Action row */}
                <div className="mt-2 flex items-center gap-1">
                  <button
                    onClick={() => equip(tool.id)}
                    className={`flex-1 rounded-md px-2 py-1 text-[10px] font-semibold transition-colors ${
                      selected
                        ? "bg-amber-500 text-black"
                        : "border border-amber-500/20 bg-slate-900/60 text-amber-200/80 hover:border-amber-400/50"
                    }`}
                  >
                    {selected ? "Equipped" : "Equip"}
                  </button>

                  {!isBare && (
                    <>
                      <button
                        onClick={() => openUpload(tool.id)}
                        title="Upload a .glb / .gltf / .fbx mesh for this tool"
                        className="flex items-center gap-1 rounded-md border border-sky-500/25 bg-sky-500/10 px-2 py-1 text-[10px] font-semibold text-sky-300 transition-colors hover:border-sky-400/60"
                      >
                        <Upload className="h-3 w-3" /> Upload
                      </button>
                      <button
                        onClick={() => convert(tool)}
                        disabled={!hasSource || busy}
                        title={
                          hasSource
                            ? "Convert to standards (.glb) and download"
                            : "Upload a mesh first"
                        }
                        className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition-colors ${
                          !hasSource || busy
                            ? "cursor-not-allowed border-slate-700/40 bg-slate-800/40 text-slate-600"
                            : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:border-emerald-400/60"
                        }`}
                      >
                        {busy ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Download className="h-3 w-3" />
                        )}
                        Convert
                      </button>
                      {override && (
                        <button
                          onClick={() => setHarvestToolAsset(tool.id, null)}
                          title="Remove uploaded mesh"
                          className="rounded-md border border-red-500/25 bg-red-500/10 p-1 text-red-300 transition-colors hover:border-red-400/60"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-1.5 text-[9px] leading-snug text-slate-500">
          Upload accepts <code className="text-amber-200/70">.glb</code>,{" "}
          <code className="text-amber-200/70">.gltf</code> or{" "}
          <code className="text-amber-200/70">.fbx</code>. Uploads are session-only
          — use <span className="text-emerald-300/80">Convert</span> to download a
          standardized <code className="text-amber-200/70">.glb</code> for the pack.
        </p>
      </div>

      {/* Gather mapping for the active tool */}
      <div>
        <div className="mb-1.5 text-[10px] font-display font-semibold uppercase tracking-wider text-amber-200/70">
          {activeTool.label} Gathers
        </div>
        {nodes.length > 0 ? (
          <div className="flex flex-col gap-1">
            {nodes.map((n) => {
              const NodeIcon = harvestNodeIcon(n.id);
              return (
                <div
                  key={n.id}
                  className="flex items-center gap-2 rounded-md border border-slate-700/40 bg-slate-900/40 px-2 py-1.5"
                >
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded"
                    style={{ background: `${n.color}22`, boxShadow: `inset 0 0 0 1px ${n.color}55` }}
                  >
                    <NodeIcon className="h-4 w-4" style={{ color: n.color }} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-medium text-slate-200">{n.label}</div>
                    <div className="truncate text-[9px] text-slate-500">→ {n.resource}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-[10px] text-slate-500">No catalogued nodes for this tool yet.</div>
        )}
        <div className="mt-1.5 flex items-center justify-between text-[10px]">
          <span className="text-slate-500">Gather clip</span>
          <code className="rounded bg-slate-950/60 px-1.5 py-0.5 text-amber-200/80">
            {gatherClipForTool(activeTool.id).name}
          </code>
        </div>
      </div>
    </div>
  );
}
