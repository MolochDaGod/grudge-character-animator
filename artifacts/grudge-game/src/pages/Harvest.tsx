import { lazy, Suspense, useState } from "react";
import { ANIM_BY_KEY, grudgeId, BARE_HAND_TOOL } from "@workspace/game-content";
import {
  HARVEST_LOADOUT,
  HARVEST_CYCLE_ORDER,
  ALLY_INSTRUCTIONS,
  ALLY_BOOK,
  harvestToolById,
  loadoutNodesForTool,
} from "@/lib/harvestLoadout";
import { harvestToolIcon, harvestNodeIcon, allyInstructionIcon } from "@/lib/itemIcons";
import { ModalPanel, Slot, KitButton, tex } from "@/components/kit";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ArrowRight, Boxes, Loader2, Move3d } from "lucide-react";

// The 3D tool-transform editor pulls in Three.js / R3F, so load it on demand
// (only when the Tool Editor tab is opened) to keep the codex page light.
const HarvestEditor = lazy(() => import("@/pages/harvest/HarvestEditor"));

export default function Harvest() {
  const [toolId, setToolId] = useState<string>(HARVEST_LOADOUT[0].id);

  const tool = harvestToolById(toolId);
  const isAllyBook = tool.id === ALLY_BOOK.id;
  const nodes = loadoutNodesForTool(tool.id);
  const clip = ANIM_BY_KEY[tool.animKey]?.clip ?? tool.animKey;
  const ToolIcon = harvestToolIcon(tool);
  const gid = grudgeId(`harvest:${tool.id}`);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <ModalPanel
        title="Harvest"
        className="w-full"
        headerRight={
          <span className="absolute right-9 top-2.5 font-mono text-[11px] text-muted-foreground">
            {gid}
          </span>
        }
      >
        <Tabs defaultValue="loadout" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="loadout" className="gap-1.5">
              <Boxes className="h-3.5 w-3.5" /> Loadout
            </TabsTrigger>
            <TabsTrigger value="editor" className="gap-1.5">
              <Move3d className="h-3.5 w-3.5" /> Tool Editor
            </TabsTrigger>
          </TabsList>

          <TabsContent value="loadout">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[260px_1fr]">
          {/* ── Tool rack ──────────────────────────────────────────────── */}
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
              Tools
            </div>
            <div className="grid grid-cols-3 gap-2">
              {HARVEST_LOADOUT.map((t) => {
                const SlotIcon = harvestToolIcon(t);
                return (
                  <Slot
                    key={t.id}
                    variant="inventory"
                    size={62}
                    selected={t.id === tool.id}
                    onClick={() => setToolId(t.id)}
                    title={t.label}
                    cornerText={t.id === BARE_HAND_TOOL.id ? undefined : t.type}
                  >
                    <SlotIcon className="h-6 w-6 text-amber-100" />
                  </Slot>
                );
              })}
            </div>

            {/* Selected tool detail */}
            <div className="mt-4 rounded border border-amber-900/30 bg-black/30 p-3">
              <div className="flex items-center gap-2">
                <ToolIcon className="h-6 w-6 shrink-0 text-amber-200" />
                <div>
                  <div className="font-serif text-sm font-bold text-amber-100">
                    {tool.label}
                  </div>
                  <div className="text-[10px] uppercase tracking-wide text-muted-foreground">
                    {tool.type} · {tool.socket}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] italic text-muted-foreground">
                {tool.description}
              </p>
              <div className="mt-3 space-y-1 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Gather anim</span>
                  <code className="rounded bg-black/40 px-1.5 py-0.5 text-amber-200/80">
                    {clip}
                  </code>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">3D mesh</span>
                  {tool.awaitingAsset ? (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-amber-300/90">
                      Awaiting asset
                    </span>
                  ) : (
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-emerald-300/90">
                      No mesh needed
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── Gather targets / ally instructions ─────────────────────── */}
          <div className="kit-scroll max-h-[440px] overflow-y-auto pr-1">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
              {isAllyBook ? "Ally Instructions" : `Gathers — ${tool.label}`}
            </div>
            {isAllyBook ? (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ALLY_INSTRUCTIONS.map((cmd) => {
                  const CmdIcon = allyInstructionIcon(cmd.id);
                  return (
                    <div
                      key={cmd.id}
                      className="flex items-start gap-2 rounded border border-border/60 bg-black/20 p-2"
                      data-testid={`ally-${cmd.id}`}
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded"
                        style={{ background: "#d8a23722", boxShadow: "inset 0 0 0 1px #d8a23755" }}
                      >
                        <CmdIcon className="h-5 w-5 text-amber-200" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-semibold text-foreground/90">
                          {cmd.label}
                        </div>
                        <div className="text-[10px] leading-snug text-muted-foreground">
                          {cmd.description}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : nodes.length > 0 ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {nodes.map((n) => {
                  const NodeIcon = harvestNodeIcon(n.id);
                  return (
                  <div
                    key={n.id}
                    className="flex items-center gap-2 rounded border border-border/60 bg-black/20 p-2"
                    data-testid={`node-${n.id}`}
                  >
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded"
                      style={{ background: `${n.color}22`, boxShadow: `inset 0 0 0 1px ${n.color}55` }}
                    >
                      <NodeIcon className="h-5 w-5" style={{ color: n.color }} />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-semibold text-foreground/90">
                        {n.label}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        → {n.resource}
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-4 text-[12px] text-muted-foreground">
                This tool gathers no catalogued nodes yet.
              </div>
            )}

            <img
              src={tex("Character_Window/CharacterWindow_Stats_Separator.png")}
              alt=""
              className="my-4 w-full opacity-80"
            />

            {/* Tool cycle order */}
            <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
              Tool Cycle Order
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {HARVEST_CYCLE_ORDER.map((id, idx) => {
                const t = harvestToolById(id);
                const CycleIcon = harvestToolIcon(t);
                return (
                  <div key={id} className="flex items-center gap-1.5">
                    <button
                      onClick={() => setToolId(id)}
                      className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] transition ${
                        id === tool.id
                          ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50"
                          : "text-muted-foreground hover:text-amber-100"
                      }`}
                    >
                      <CycleIcon className="h-3.5 w-3.5" />
                      {t.label}
                    </button>
                    {idx < HARVEST_CYCLE_ORDER.length - 1 && (
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground/60" />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-5 flex items-center gap-3">
              <KitButton onClick={() => setToolId(BARE_HAND_TOOL.id)} tone="yellow">
                Unequip → Bare Hands
              </KitButton>
              <span className="text-[10px] text-muted-foreground">
                Tool meshes &amp; gather clips drop into the marked seam when assets ship.
              </span>
            </div>
          </div>
        </div>
          </TabsContent>

          <TabsContent value="editor">
            <Suspense
              fallback={
                <div className="flex h-[480px] items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Loading 3D editor…
                </div>
              }
            >
              <HarvestEditor />
            </Suspense>
          </TabsContent>
        </Tabs>
      </ModalPanel>
    </div>
  );
}
