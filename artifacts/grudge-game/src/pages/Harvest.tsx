import { useMemo, useState } from "react";
import {
  HARVEST_TOOLS,
  HARVEST_TOOLS_WITH_HAND,
  HARVEST_TOOL_BY_ID,
  BARE_HAND_TOOL,
  TOOL_CYCLE_ORDER,
  HARVEST_NODE_BY_ID,
  nodesForTool,
  ANIM_BY_KEY,
  grudgeId,
  type HarvestToolDef,
} from "@workspace/game-content";
import { ModalPanel, Slot, KitButton, tex } from "@/components/kit";
import { useGrudgeWeapons, flattenWeapons } from "@/lib/grudge-api";
import { ArrowRight } from "lucide-react";

/** Resolve a GRUDGE API weapon emoji for a tool that behaves as a weapon family. */
function useWeaponGlyphForType() {
  const weaponsQ = useGrudgeWeapons();
  return useMemo(() => {
    const flat = flattenWeapons(weaponsQ.data);
    return (tool: HarvestToolDef): string | undefined => {
      const hit = flat.find(
        (w) => (w.grudgeType ?? "").toLowerCase() === tool.type.toLowerCase() && w.emoji,
      );
      return hit?.emoji;
    };
  }, [weaponsQ.data]);
}

export default function Harvest() {
  const [toolId, setToolId] = useState<string>(HARVEST_TOOLS[0].id);
  const weaponGlyphFor = useWeaponGlyphForType();

  const tool =
    toolId === BARE_HAND_TOOL.id
      ? BARE_HAND_TOOL
      : HARVEST_TOOL_BY_ID[toolId] ?? HARVEST_TOOLS[0];
  const nodes = nodesForTool(tool.id);
  const clip = ANIM_BY_KEY[tool.animKey]?.clip ?? tool.animKey;
  const apiGlyph = weaponGlyphFor(tool);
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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[260px_1fr]">
          {/* ── Tool rack ──────────────────────────────────────────────── */}
          <div>
            <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
              Tools
            </div>
            <div className="grid grid-cols-3 gap-2">
              {HARVEST_TOOLS_WITH_HAND.map((t) => {
                const g = weaponGlyphFor(t) ?? t.glyph ?? "•";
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
                    <span className="text-2xl leading-none">{g}</span>
                  </Slot>
                );
              })}
            </div>

            {/* Selected tool detail */}
            <div className="mt-4 rounded border border-amber-900/30 bg-black/30 p-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl leading-none">{apiGlyph ?? tool.glyph}</span>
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

          {/* ── Gather targets ─────────────────────────────────────────── */}
          <div className="kit-scroll max-h-[440px] overflow-y-auto pr-1">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-amber-200/90">
              Gathers — {tool.label}
            </div>
            {nodes.length > 0 ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {nodes.map((n) => (
                  <div
                    key={n.id}
                    className="flex items-center gap-2 rounded border border-border/60 bg-black/20 p-2"
                    data-testid={`node-${n.id}`}
                  >
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded text-xl"
                      style={{ background: `${n.color}22`, boxShadow: `inset 0 0 0 1px ${n.color}55` }}
                    >
                      {n.glyph}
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
                ))}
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
              {TOOL_CYCLE_ORDER.map((id, idx) => {
                const t = HARVEST_TOOL_BY_ID[id];
                if (!t) return null;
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
                      <span className="text-sm leading-none">{t.glyph}</span>
                      {t.label}
                    </button>
                    {idx < TOOL_CYCLE_ORDER.length - 1 && (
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
      </ModalPanel>
    </div>
  );
}
