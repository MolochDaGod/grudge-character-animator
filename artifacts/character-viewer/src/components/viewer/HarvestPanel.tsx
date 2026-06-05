import { useCharacterStore } from "../../hooks/useCharacterStore";
import {
  HARVEST_LOADOUT,
  HARVEST_CYCLE_ORDER,
  BARE_HAND_TOOL,
  harvestToolById,
  loadoutNodesForTool,
  gatherClipForTool,
  type HarvestToolDef,
} from "../../types/harvestTools";
import { harvestToolIcon, harvestNodeIcon } from "../selector/selectorIcons";

/**
 * Harvest sidebar tab: pick a gathering tool, see which nodes it works, and the
 * cycle order. Selecting a tool equips it (and, in the Harvest stance, plays the
 * placeholder gather clip). Real tool meshes + gather clips are not in the pack
 * yet, so every tool shows an "awaiting asset" badge — the seam is clearly
 * labelled but fully wired.
 */
export function HarvestPanel() {
  const stanceMode = useCharacterStore((s) => s.stanceMode);
  const setStanceMode = useCharacterStore((s) => s.setStanceMode);
  const activeHarvestTool = useCharacterStore((s) => s.activeHarvestTool);
  const setHarvestTool = useCharacterStore((s) => s.setHarvestTool);
  const cycleHarvestTool = useCharacterStore((s) => s.cycleHarvestTool);

  const activeId = activeHarvestTool ?? BARE_HAND_TOOL.id;
  const activeTool: HarvestToolDef = harvestToolById(activeId);
  const nodes = loadoutNodesForTool(activeTool.id);
  const gatherClip = gatherClipForTool(activeTool.id);
  const ActiveToolIcon = harvestToolIcon(activeTool.id);
  const inHarvest = stanceMode === "harvest";

  return (
    <div className="flex flex-col gap-3">
      {/* Stance hint / enter */}
      {!inHarvest && (
        <button
          onClick={() => setStanceMode("harvest")}
          className="w-full rounded-lg bg-amber-500 py-2 text-xs font-bold text-black transition-colors hover:bg-amber-400"
        >
          Enter Harvest Stance
        </button>
      )}
      {inHarvest && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-300">
          Harvest stance active — weapon stowed, tool in hand.
        </div>
      )}

      {/* Tool picker */}
      <div>
        <div className="mb-1.5 text-[10px] font-display font-semibold uppercase tracking-wider text-amber-200/70">
          Tool
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {HARVEST_LOADOUT.map((t) => {
            const selected = t.id === activeTool.id;
            const ToolIcon = harvestToolIcon(t.id);
            return (
              <button
                key={t.id}
                onClick={() => setHarvestTool(t.id === BARE_HAND_TOOL.id ? null : t.id)}
                title={t.label}
                className={`flex flex-col items-center gap-1 rounded-md border px-1 py-2 transition-colors ${
                  selected
                    ? "border-amber-400 bg-amber-500/15"
                    : "border-amber-500/15 bg-slate-900/50 hover:border-amber-400/50"
                }`}
              >
                <ToolIcon className="h-5 w-5 text-amber-100" />
                <span className="text-[9px] leading-tight text-slate-300">{t.label}</span>
              </button>
            );
          })}
        </div>
        <button
          onClick={cycleHarvestTool}
          className="mt-1.5 w-full rounded-md border border-amber-500/20 bg-slate-900/50 py-1 text-[10px] font-semibold text-amber-200/80 transition-colors hover:border-amber-400/50"
        >
          ⟳ Cycle Tool
        </button>
      </div>

      {/* Selected tool detail */}
      <div className="rounded-lg border border-amber-500/15 bg-slate-900/40 p-2.5">
        <div className="flex items-center gap-2">
          <ActiveToolIcon className="h-6 w-6 shrink-0 text-amber-200" />
          <div className="min-w-0">
            <div className="truncate text-xs font-display font-bold text-amber-100">
              {activeTool.label}
            </div>
            <div className="text-[9px] uppercase tracking-wide text-slate-500">
              {activeTool.type} · {activeTool.socket}
            </div>
          </div>
        </div>
        <p className="mt-1.5 text-[10px] italic leading-snug text-slate-400">
          {activeTool.description}
        </p>
        <div className="mt-2 space-y-1 text-[10px]">
          <div className="flex items-center justify-between">
            <span className="text-slate-500">Gather clip</span>
            <code className="rounded bg-slate-950/60 px-1.5 py-0.5 text-amber-200/80">
              {gatherClip.name}
            </code>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500">3D mesh</span>
            {activeTool.awaitingAsset ? (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-amber-300/90">
                Awaiting asset
              </span>
            ) : (
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] uppercase tracking-wide text-emerald-300/90">
                No mesh needed
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Node mapping */}
      <div>
        <div className="mb-1.5 text-[10px] font-display font-semibold uppercase tracking-wider text-amber-200/70">
          Gathers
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
      </div>

      {/* Cycle order */}
      <div>
        <div className="mb-1.5 text-[10px] font-display font-semibold uppercase tracking-wider text-amber-200/70">
          Cycle Order
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {HARVEST_CYCLE_ORDER.map((id, idx) => {
            const t = harvestToolById(id);
            const ToolIcon = harvestToolIcon(id);
            return (
              <span key={id} className="flex items-center gap-1">
                <button
                  onClick={() => setHarvestTool(id)}
                  title={t.label}
                  className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition-colors ${
                    id === activeTool.id
                      ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40"
                      : "text-slate-400 hover:text-amber-100"
                  }`}
                >
                  <ToolIcon className="h-3.5 w-3.5" />
                </button>
                {idx < HARVEST_CYCLE_ORDER.length - 1 && (
                  <span className="text-slate-600">→</span>
                )}
              </span>
            );
          })}
        </div>
      </div>

      <div className="rounded-md border border-slate-700/40 bg-slate-900/30 px-2 py-1.5 text-[9px] leading-snug text-slate-500">
        Tool meshes &amp; gather clips drop into the seam (<code className="text-amber-200/70">harvestTools.ts</code>)
        when the asset pack ships — no other wiring needed.
      </div>
    </div>
  );
}
