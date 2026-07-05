import { useMemo, useState } from "react";
import {
  Award,
  Lock,
  Minus,
  Plus,
  Star,
  X,
} from "lucide-react";
import {
  MASTERY_TREES,
  MASTERY_TREE_BY_ID,
  masteryPointsForLevel,
  masteryPoolCap,
  masteryPointsSpent,
  masteryPointsSpentInTree,
  masteryNodeRank,
  masteryNodeUnlocked,
  canAllocateMastery,
  canDeallocateMastery,
  type MasteryTreeId,
} from "@workspace/game-content";
import { usePanelStore } from "@/state/panelStore";
import { useCharacterTruthStore } from "@/state/characterTruthStore";
import { masteryBonusIcon } from "@/lib/itemIcons";
import { entityLevelKind, resolvePanelEntity } from "@/lib/panelEntity";
import { DEFAULT_PLAYER_ATTRS } from "@/pages/PanelData";
import { calculateStats } from "@/lib/characterStats";

// ── /world Weapons-Mastery readout + quick-allocate popover ───────────────────
//
// A compact in-world surface so players can SEE earned mastery points and the
// active weapon tree's progress, and SPEND points without leaving the action.
//
// No new source of truth: this reads/writes the SAME shared panelStore the Main
// Panel mastery tree uses (`masteryAlloc` + `activeMasteryTree`, per entity) and
// gates every allocation through the pure game-content APIs
// (`canAllocateMastery` / `canDeallocateMastery`). The active tree is the
// player's chosen specialization — the one whose bonuses fold into combat.
// Real Grudge ObjectStore sprite art per mastery bonus (lucide fallback),
// shared with the action bar via masteryBonusIcon (never emoji).

export function MasteryHud() {
  const activeEntityId = usePanelStore((s) => s.activeEntityId);
  const masteryAlloc = usePanelStore((s) => s.masteryAlloc);
  const activeMasteryTree = usePanelStore((s) => s.activeMasteryTree);
  const allocateMastery = usePanelStore((s) => s.allocateMastery);
  const deallocateMastery = usePanelStore((s) => s.deallocateMastery);
  const setActiveMasteryTree = usePanelStore((s) => s.setActiveMasteryTree);
  const playerLevel = usePanelStore((s) => s.level);
  const character = useCharacterTruthStore((s) => s.character);

  // Match the panel's mastery tree exactly: same entity, same level → the same
  // earned-points total, so the readout never disagrees with the full panel.
  const kind = entityLevelKind(activeEntityId);
  const level = useMemo(() => {
    const classId = (character?.classId ?? "warrior") as keyof typeof DEFAULT_PLAYER_ATTRS;
    const attrs = DEFAULT_PLAYER_ATTRS[classId] ?? DEFAULT_PLAYER_ATTRS.warrior;
    const stats = calculateStats(attrs);
    return resolvePanelEntity(activeEntityId, {
      playerLevel,
      character,
      attrPoints: attrs,
      derivedStats: stats,
    }).level;
  }, [activeEntityId, playerLevel, character]);

  const alloc = masteryAlloc[activeEntityId] ?? {};
  const treeId = (activeMasteryTree[activeEntityId] as MasteryTreeId) ?? MASTERY_TREES[0].id;
  const tree = MASTERY_TREE_BY_ID[treeId] ?? MASTERY_TREES[0];

  const earned = masteryPointsForLevel(level, kind);
  const poolCap = masteryPoolCap(kind);
  const spent = masteryPointsSpent(alloc);
  const available = earned - spent;
  const spentInTree = masteryPointsSpentInTree(alloc, tree.id);

  const [open, setOpen] = useState(false);

  // Nodes laid out tier→col so the popover reads top (signature at the bottom).
  const nodes = useMemo(
    () => [...tree.nodes].sort((a, b) => a.tier - b.tier || a.col - b.col),
    [tree],
  );

  return (
    <div className="pointer-events-none absolute left-1/2 top-3 z-30 flex -translate-x-1/2 flex-col items-center gap-2">
      {/* Compact readout pill — click to open the quick-allocate popover */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Weapons Mastery — click to allocate points"
        className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-amber-400/40 bg-black/60 px-3 py-1.5 text-[11px] backdrop-blur transition-colors hover:bg-black/75"
      >
        <Award className="h-4 w-4" style={{ color: tree.color }} />
        <span className="font-semibold uppercase tracking-wide text-amber-100">
          {tree.label}
        </span>
        <span className="font-mono text-white/60">
          {spentInTree}/{tree.maxPoints}
        </span>
        <span
          className={
            "rounded-full px-2 py-0.5 font-mono font-bold " +
            (available > 0 ? "bg-emerald-500/20 text-emerald-300" : "bg-white/10 text-white/40")
          }
        >
          {available} pt{available === 1 ? "" : "s"}
        </span>
      </button>

      {/* Quick-allocate popover */}
      {open && (
        <div
          className="pointer-events-auto w-72 rounded-xl border border-amber-400/30 bg-zinc-950/90 p-3 shadow-2xl backdrop-blur"
          style={{ boxShadow: `0 10px 30px rgba(0,0,0,.6)` }}
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-amber-200/80">
              <Award className="h-3.5 w-3.5" style={{ color: tree.color }} />
              Weapons Mastery
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close mastery panel"
              className="flex h-6 w-6 items-center justify-center rounded-md text-white/50 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Pool summary */}
          <div className="mb-2 flex items-center justify-between rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px]">
            <span className="text-white/55">
              Pool <span className="font-mono text-white/80">{spent}/{earned}</span> · Lv.{level}/{poolCap}
            </span>
            <span
              className={
                "font-mono font-bold " + (available > 0 ? "text-emerald-300" : "text-white/40")
              }
            >
              {available} available
            </span>
          </div>

          {/* Specialization picker (active weapon tree) */}
          <div className="mb-2 flex flex-wrap gap-1">
            {MASTERY_TREES.map((t) => {
              const tSpent = masteryPointsSpentInTree(alloc, t.id);
              const isActive = t.id === tree.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveMasteryTree(activeEntityId, t.id)}
                  className={
                    "rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition-colors " +
                    (isActive
                      ? "bg-white/10"
                      : "border-white/10 bg-black/30 text-white/55 hover:bg-white/10")
                  }
                  style={
                    isActive
                      ? { borderColor: t.color, color: t.color }
                      : undefined
                  }
                >
                  {t.label}
                  {tSpent > 0 ? ` ${tSpent}` : ""}
                </button>
              );
            })}
          </div>

          {/* Node list with +/- allocate controls (pure-API gated) */}
          <div className="space-y-1">
            {nodes.map((node) => {
              const rank = masteryNodeRank(alloc, tree.id, node.id);
              const unlocked = masteryNodeUnlocked(alloc, tree, node);
              const canAdd = canAllocateMastery(alloc, level, tree, node, kind).ok;
              const canSub = canDeallocateMastery(alloc, tree, node);
              const maxed = rank >= node.maxRanks;
              const Icon = masteryBonusIcon(node.bonusKind);
              return (
                <div
                  key={node.id}
                  className="flex items-center gap-2 rounded-md border border-white/5 bg-white/[0.03] px-2 py-1"
                  title={node.description}
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded"
                    style={{ color: rank > 0 ? tree.color : "rgba(255,255,255,.4)" }}
                  >
                    {unlocked || rank > 0 ? (
                      <Icon className="h-4 w-4" size={16} />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1 truncate text-[11px] font-medium text-white/85">
                      {node.label}
                      {node.signature && (
                        <Star className="h-3 w-3 shrink-0" style={{ color: tree.color }} />
                      )}
                    </span>
                    <span className="text-[9px] text-white/40">
                      {unlocked ? node.description : `Requires ${node.reqPoints} pts in ${tree.label}`}
                    </span>
                  </span>
                  <span
                    className="shrink-0 font-mono text-[10px] font-bold"
                    style={{ color: maxed ? tree.color : rank > 0 ? "#facc15" : "rgba(255,255,255,.35)" }}
                  >
                    {rank}/{node.maxRanks}
                  </span>
                  <button
                    type="button"
                    onClick={() => deallocateMastery(activeEntityId, tree.id, node.id)}
                    disabled={!canSub}
                    aria-label={`Refund a point from ${node.label}`}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/15 bg-black/40 text-white/70 enabled:hover:bg-white/15 disabled:cursor-default disabled:opacity-30"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => allocateMastery(activeEntityId, level, tree.id, node.id)}
                    disabled={!canAdd}
                    aria-label={`Allocate a point to ${node.label}`}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-amber-400/30 bg-amber-500/15 text-amber-200 enabled:hover:bg-amber-500/30 disabled:cursor-default disabled:opacity-30"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="mt-2 text-[9px] leading-snug text-white/40">
            Only your active specialization buffs combat. Full star chart &amp; respec
            live in the Main Panel.
          </div>
        </div>
      )}
    </div>
  );
}
