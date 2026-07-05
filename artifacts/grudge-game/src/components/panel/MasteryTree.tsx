import { useMemo, useState, useEffect } from 'react';
import {
  Swords, Crosshair, Zap, Gauge, ShieldOff, Droplet, RotateCcw, Lock, Star, BadgeCheck,
  ExternalLink,
  type LucideIcon,
} from 'lucide-react';
import {
  MASTERY_TREES,
  MASTERY_TREE_BY_ID,
  MASTERY_BONUS_DEFS,
  masteryPointsForLevel,
  masteryPointsSpent,
  masteryPointsSpentInTree,
  masteryNodeRank,
  masteryNodeUnlocked,
  canAllocateMastery,
  aggregateMasteryBonusesForTree,
  masteryPoolCap,
  type EntityLevelKind,
  type MasteryBonusKind,
  type MasteryTreeId,
  type MasteryNode,
} from '@workspace/game-content';
import { usePanelStore } from '@/state/panelStore';

/**
 * "Weapons Mastery" — a WoW-style point-allocation talent tree per weapon type.
 * Renders the shared 7-node star chart (positions/ranks/unlock gates from the
 * pure game-content defs) for the selected weapon tree, lets the player spend a
 * SHARED pool (1 point per character level, capped at MASTERY_POOL_CAP) into
 * 1/3/5-rank nodes, and surfaces the aggregate passive combat bonuses that fold
 * into the character stat engine.
 *
 * Left-click a node to add a rank; right-click (or Shift+click) to refund one.
 * Styled with Main Panel CSS vars (mainpanel.css) — lucide icons only, no emoji.
 */

const BONUS_ICONS: Record<MasteryBonusKind, LucideIcon> = {
  damage: Swords,
  crit: Crosshair,
  critDamage: Zap,
  attackSpeed: Gauge,
  armorPen: ShieldOff,
  lifesteal: Droplet,
};

// Star-chart geometry: 3 columns × 5 tiers mapped to a percentage canvas.
const COL_X = ['18%', '50%', '82%'];
const TIER_Y = ['10%', '30%', '50%', '70%', '90%'];
const CHART_HEIGHT = 420;

function nodePos(node: MasteryNode): { x: string; y: string } {
  return { x: COL_X[node.col] ?? '50%', y: TIER_Y[node.tier] ?? '50%' };
}

export function MasteryTree({
  entityId,
  level,
  kind = 'character',
}: {
  entityId: string;
  level: number;
  kind?: EntityLevelKind;
}) {
  const masteryAlloc = usePanelStore((s) => s.masteryAlloc);
  const allocateMastery = usePanelStore((s) => s.allocateMastery);
  const deallocateMastery = usePanelStore((s) => s.deallocateMastery);
  const resetMasteryTree = usePanelStore((s) => s.resetMasteryTree);
  const resetAllMastery = usePanelStore((s) => s.resetAllMastery);
  const activeMasteryTree = usePanelStore((s) => s.activeMasteryTree);
  const setActiveMasteryTree = usePanelStore((s) => s.setActiveMasteryTree);

  const alloc = masteryAlloc[entityId] ?? {};

  // The selected tree is ALSO the player's active specialization — mastery only
  // buffs weapons of its own type, so only this tree's bonuses fold into stats.
  const treeId = (activeMasteryTree[entityId] as MasteryTreeId) ?? MASTERY_TREES[0].id;
  const setTreeId = (id: MasteryTreeId) => setActiveMasteryTree(entityId, id);
  const tree = MASTERY_TREE_BY_ID[treeId] ?? MASTERY_TREES[0];

  const earned = masteryPointsForLevel(level, kind);
  const poolCap = masteryPoolCap(kind);
  const spent = masteryPointsSpent(alloc);
  const available = earned - spent;
  const spentInTree = masteryPointsSpentInTree(alloc, tree.id);

  // Only the ACTIVE tree's bonuses apply (these are what Panel folds into stats).
  const totals = useMemo(() => aggregateMasteryBonusesForTree(alloc, tree.id), [alloc, tree.id]);

  const [hover, setHover] = useState<{ node: MasteryNode; x: number; y: number } | null>(null);

  // Clear the tooltip if the active tree changes out from under it.
  useEffect(() => setHover(null), [treeId]);

  // Node-id → center, for drawing star edges.
  const centers = useMemo(() => {
    const m: Record<string, { x: string; y: string }> = {};
    for (const n of tree.nodes) m[n.id] = nodePos(n);
    return m;
  }, [tree]);

  return (
    <>
      <div className="section-title" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        Weapons Mastery
        <span style={{ fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          Pool {spent}/{earned} spent
        </span>
        <a
          href={`${import.meta.env.BASE_URL}mastery.html`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 5,
            fontSize: 11, color: 'var(--gold)', textDecoration: 'none',
            border: '1px solid var(--border-dim)', borderRadius: 8, padding: '4px 10px',
            fontFamily: 'var(--font-body)', fontWeight: 400,
          }}
        >
          <ExternalLink size={12} /> View shareable mastery guide
        </a>
      </div>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 12 }}>
        Earn 1 mastery point per level (Lv.{level}/{poolCap}, {kind === 'unit' ? 'unit' : 'character'} cap) into one shared pool spent across all weapon trees.
        Left-click a node to rank it up; right-click or Shift+click to refund.
      </div>

      {/* Tree selector */}
      <div className="tree-selector">
        {MASTERY_TREES.map((t) => {
          const tSpent = masteryPointsSpentInTree(alloc, t.id);
          return (
            <button
              key={t.id}
              className={`tree-btn ${t.id === treeId ? 'active' : ''}`}
              onClick={() => setTreeId(t.id)}
              style={{ borderColor: t.id === treeId ? t.color : undefined, color: t.id === treeId ? t.color : undefined }}
            >
              {t.label}{tSpent > 0 ? ` (${tSpent})` : ''}
            </button>
          );
        })}
      </div>

      {/* Pool + reset controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '12px 0', flexWrap: 'wrap' }}>
        <div className="card" style={{ padding: '8px 12px', textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Available</div>
          <div style={{ fontSize: 20, color: available > 0 ? 'var(--green)' : 'var(--muted)', fontFamily: 'var(--font-display)', fontWeight: 700 }}>{available}</div>
        </div>
        <div className="card" style={{ padding: '8px 12px', textAlign: 'center' }}>
          <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1 }}>In {tree.label}</div>
          <div style={{ fontSize: 20, color: tree.color, fontFamily: 'var(--font-display)', fontWeight: 700 }}>{spentInTree}/{tree.maxPoints}</div>
        </div>
        <button
          onClick={() => resetMasteryTree(entityId, tree.id)}
          disabled={spentInTree === 0}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, cursor: spentInTree === 0 ? 'default' : 'pointer',
            background: 'linear-gradient(135deg,#1e1510,#160e08)', border: '1px solid var(--border-dim)',
            color: spentInTree === 0 ? 'var(--dim)' : 'var(--muted)', fontSize: 12,
          }}
        >
          <RotateCcw size={12} /> Reset {tree.label}
        </button>
        <button
          onClick={() => resetAllMastery(entityId)}
          disabled={spent === 0}
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 8, cursor: spent === 0 ? 'default' : 'pointer',
            background: 'linear-gradient(135deg,#1e1510,#160e08)', border: '1px solid var(--border-dim)',
            color: spent === 0 ? 'var(--dim)' : 'var(--red)', fontSize: 12,
          }}
        >
          <RotateCcw size={12} /> Reset All
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(280px,1fr) 220px', gap: 16, alignItems: 'start' }}>
        {/* Star chart */}
        <div
          style={{
            position: 'relative', height: CHART_HEIGHT, borderRadius: 10,
            border: `1px solid var(--border-dim)`,
            background: `radial-gradient(circle at 50% 40%, ${tree.color}14, transparent 70%), linear-gradient(135deg,#140d08,#0c0805)`,
            overflow: 'hidden',
          }}
          onClick={() => setHover(null)}
        >
          {/* Edges */}
          <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            {tree.nodes.flatMap((n) =>
              n.links.map((linkId) => {
                const from = centers[n.id];
                const to = centers[linkId];
                if (!from || !to) return null;
                const ranked = masteryNodeRank(alloc, tree.id, n.id) > 0 && masteryNodeRank(alloc, tree.id, linkId) > 0;
                return (
                  <line
                    key={`${n.id}->${linkId}`}
                    x1={from.x} y1={from.y} x2={to.x} y2={to.y}
                    stroke={ranked ? tree.color : 'var(--border-dim)'}
                    strokeWidth={ranked ? 2 : 1}
                    strokeDasharray={ranked ? undefined : '4 4'}
                  />
                );
              }),
            )}
          </svg>

          {/* Nodes */}
          {tree.nodes.map((node) => {
            const pos = nodePos(node);
            const rank = masteryNodeRank(alloc, tree.id, node.id);
            const unlocked = masteryNodeUnlocked(alloc, tree, node);
            const maxed = rank >= node.maxRanks;
            const canAdd = canAllocateMastery(alloc, level, tree, node, kind).ok;
            const Icon = BONUS_ICONS[node.bonusKind];
            const size = node.signature ? 64 : 52;
            const borderColor = rank > 0 ? tree.color : unlocked ? 'var(--border2)' : 'var(--border-dim)';
            return (
              <div
                key={node.id}
                style={{
                  position: 'absolute', left: pos.x, top: pos.y, transform: 'translate(-50%,-50%)',
                  width: size, textAlign: 'center', zIndex: 1,
                }}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (e.shiftKey) deallocateMastery(entityId, tree.id, node.id);
                    else allocateMastery(entityId, level, tree.id, node.id);
                  }}
                  onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); deallocateMastery(entityId, tree.id, node.id); }}
                  onMouseEnter={(e) => setHover({ node, x: e.clientX, y: e.clientY })}
                  onMouseMove={(e) => setHover({ node, x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setHover(null)}
                  title=""
                  style={{
                    width: size, height: size, borderRadius: node.signature ? '50%' : 12,
                    border: `2px solid ${borderColor}`, cursor: 'pointer', position: 'relative',
                    background: rank > 0
                      ? `radial-gradient(circle at 50% 35%, ${tree.color}55, #140d08)`
                      : 'linear-gradient(135deg,#1e1510,#120c07)',
                    color: unlocked ? (rank > 0 ? tree.color : 'var(--muted)') : 'var(--dim)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    boxShadow: maxed ? `0 0 12px ${tree.color}88` : 'none',
                    opacity: unlocked || rank > 0 ? 1 : 0.55,
                  }}
                >
                  {unlocked || rank > 0
                    ? <Icon size={node.signature ? 26 : 20} />
                    : <Lock size={16} />}
                  {node.signature && (
                    <Star size={12} style={{ position: 'absolute', top: 3, right: 3, color: tree.color }} />
                  )}
                  {/* rank pip */}
                  <span style={{
                    position: 'absolute', bottom: -8, left: '50%', transform: 'translateX(-50%)',
                    fontSize: 10, fontFamily: 'var(--font-mono)', fontWeight: 700,
                    padding: '0 6px', borderRadius: 6,
                    background: '#0a0705', border: `1px solid ${borderColor}`,
                    color: maxed ? tree.color : rank > 0 ? 'var(--gold)' : 'var(--dim)',
                  }}>{rank}/{node.maxRanks}</span>
                </button>
                <div style={{
                  fontSize: 10, marginTop: 10, color: rank > 0 ? tree.color : 'var(--muted)',
                  fontFamily: 'var(--font-display)', lineHeight: 1.2,
                }}>{node.label}</div>
                {!canAdd && !maxed && available > 0 && unlocked === false && (
                  <div style={{ fontSize: 8, color: 'var(--dim)' }}>req {node.reqPoints}</div>
                )}
              </div>
            );
          })}

          {/* Tooltip */}
          {hover && (
            <div style={{
              position: 'fixed', left: hover.x + 14, top: hover.y + 14, zIndex: 50,
              maxWidth: 240, padding: '8px 10px', borderRadius: 8, pointerEvents: 'none',
              background: '#0a0705', border: `1px solid ${tree.color}`,
              boxShadow: '0 6px 18px rgba(0,0,0,.6)',
            }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 13, color: tree.color, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                {hover.node.label}{hover.node.signature && <Star size={11} style={{ color: tree.color }} />}
              </div>
              <div style={{ fontSize: 11, color: 'var(--gold)', margin: '3px 0' }}>{hover.node.description}</div>
              <div style={{ fontSize: 10, color: 'var(--muted)' }}>
                Max rank {hover.node.maxRanks}
                {hover.node.reqPoints > 0 ? ` · requires ${hover.node.reqPoints} pts in ${tree.label}` : ''}
              </div>
            </div>
          )}
        </div>

        {/* Active-specialization bonus summary (this tree only) */}
        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <BadgeCheck size={13} style={{ color: tree.color }} /> Active: {tree.label}
          </div>
          <div style={{ fontSize: 10, color: 'var(--dim)', marginBottom: 10, lineHeight: 1.4 }}>
            Only your active weapon specialization applies to combat.
          </div>
          {Object.values(MASTERY_BONUS_DEFS).map((def) => {
            const v = totals[def.kind] ?? 0;
            const Icon = BONUS_ICONS[def.kind];
            return (
              <div key={def.kind} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '6px 0', borderBottom: '1px solid var(--border-dim)',
                color: v > 0 ? 'var(--gold)' : 'var(--dim)',
              }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
                  <Icon size={14} /> {def.label}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 12 }}>
                  {v > 0 ? `+${v}%` : '—'}
                </span>
              </div>
            );
          })}
          <div style={{ fontSize: 10, color: 'var(--muted)', marginTop: 10, lineHeight: 1.5 }}>
            Mastery only buffs the weapon type it&apos;s invested in. Your active {tree.label} bonuses fold into
            Derived Stats &amp; Combat Power; switch trees to re-spec which weapon you specialize in.
          </div>
        </div>
      </div>
    </>
  );
}
