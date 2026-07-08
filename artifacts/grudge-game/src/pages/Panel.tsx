import React, { useState, useMemo, useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import {
  Swords, Coins, Check, Lock, Star, Backpack, Zap, Hexagon, X
} from 'lucide-react';
import '../styles/mainpanel.css';
import {
  MP_ENTITY_ORDER,
  TOTAL_POINTS,
  ATTR_META,
  STAT_LABELS,
  TABS,
  SAMPLE_QUESTS,
  GUILD_MEMBERS,
  RANK_ORDER,
  UNIT_ENTITIES,
} from './PanelData';
import { QuickCraft } from '@/components/panel/QuickCraft';
import {
  useGrudgeWeaponSkills,
  findWeaponType,
  weaponSkillGridCoupled,
  offhandModifierKind,
  grudgeAssetUrl,
  FlatWeaponSkill
} from '@/lib/grudge-api';
import {
  CLASSES,
  CLASS_BY_ID,
  BARE_HAND_TOOL,
  aggregateMasteryBonusesForTree,
  MASTERY_TREES,
  CHARACTER_MAX_LEVEL,
  type ClassId,
} from '@workspace/game-content';
import { HARVEST_LOADOUT } from '@/lib/harvestLoadout';
import { RACE_IDS, RACE_ASSETS, getPreset, asAnimPack } from '@workspace/character-kit';
import { presetForLoadout } from '@/lib/loadoutPreset';
import { ActionBar } from '@/components/actionbar/ActionBar';
import { useSkillHotkeyLabels, SKILL_SLOT_COUNT } from '@/lib/actionBar';
import { skillsForEquipped } from '@/pages/world/worldSkills';
import { worldSkillIcon } from '@/lib/itemIcons';
import { useHudStore } from '@/state/hudStore';
import { KitTabs } from '@/components/kit';
import { entityEmblem, classEmblem } from '@/lib/emblems';
import { pickDeterministic } from '@/lib/usePersisted';
import { usePanelStore } from '@/state/panelStore';
import { useCharacterTruthStore } from '@/state/characterTruthStore';
import {
  defaultAttrPointsForEntity,
  resolvePanelEntity,
} from '@/lib/panelEntity';
import { EquipmentLoadout } from '@/components/EquipmentLoadout';
import { InventoryBag } from '@/components/InventoryBag';
import { SkillIcon, ATTR_FALLBACK_ICON, harvestToolIcon } from '@/lib/itemIcons';
import { calculateStats, calculateCombatPower, buildRating, buildTier, fmtStat } from '@/lib/characterStats';
import { ALL_SLOT_IDS, inferWeaponTypeId } from '@/lib/equipmentSlots';
import { MasteryTree } from '@/components/panel/MasteryTree';
import { WeaponSkillsFeed } from '@/components/panel/WeaponSkillsFeed';



/** Attribute icon (supplied 64px art) with a lucide vector fallback. */
function AttrIcon({ id, icon, color, size = 28 }: { id: string; icon: string; color?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (icon && !failed) {
    return <img src={icon} alt="" style={{ width: size, height: size, objectFit: 'contain' }} onError={() => setFailed(true)} />;
  }
  const Cmp = ATTR_FALLBACK_ICON[id];
  return Cmp ? <Cmp size={size} color={color} /> : null;
}

/** Ornate race/class/faction emblem with a lucide vector fallback (entity chips & preview). */
function Emblem({ url, size }: { url: string | null; size: number }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);
  if (url && !failed) {
    return <img src={url} alt="" style={{ width: size, height: size, objectFit: 'contain' }} onError={() => setFailed(true)} />;
  }
  return <Hexagon size={Math.round(size * 0.7)} className="text-amber-200/50" />;
}


const CLASS_NAME_TO_ID: Record<string, ClassId> = {
  Warrior: 'warrior', Mage: 'mage', Ranger: 'ranger', Worge: 'worge', Beast: 'worge'
};

function classIdFor(name: string): ClassId {
  return CLASS_NAME_TO_ID[name] ?? 'warrior';
}

export interface MainPanelAppProps {
  /** Full codex page vs in-world overlay chrome. */
  variant?: 'page' | 'overlay';
  onClose?: () => void;
}

export function MainPanelApp({ variant = 'page', onClose }: MainPanelAppProps) {
  const [, setLocation] = useLocation();
  const isOverlay = variant === 'overlay';
  // ── Ephemeral UI state (stays local) ────────────────────────────────────────
  const [rcolMode, setRcolMode] = useState<'inv' | 'skills'>('inv');
  const [blockPreview, setBlockPreview] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('equipment');
  const [activeClassId, setActiveClassId] = useState<ClassId>('warrior');

  // ── Durable domain state (single typed zustand persist store) ────────────────
  const activeEntityId = usePanelStore((s) => s.activeEntityId);
  const setActiveEntityId = usePanelStore((s) => s.setActiveEntityId);
  const gear = usePanelStore((s) => s.gear);
  const attrPointsOverrides = usePanelStore((s) => s.attrOverrides);
  const setAttrPointsOverrides = usePanelStore((s) => s.setAttrOverrides);
  const questState = usePanelStore((s) => s.questState);
  const setQuestState = usePanelStore((s) => s.setQuestState);
  const selectedLoadout = usePanelStore((s) => s.selectedLoadout);
  const setSelectedLoadout = usePanelStore((s) => s.setSelectedLoadout);
  const worldRace = usePanelStore((s) => s.race);
  const setWorldRace = usePanelStore((s) => s.setRace);
  const masteryAlloc = usePanelStore((s) => s.masteryAlloc);
  const activeMasteryTree = usePanelStore((s) => s.activeMasteryTree);
  const playerLevel = usePanelStore((s) => s.level);
  const character = useCharacterTruthStore((s) => s.character);

  // Action bar — the SAME six skills + shared keybinds the Game HUD and the 3D
  // world use, derived from the equipped loadout's animPack. Hotkey labels read
  // from the shared bindings source for the interface's configured camera mode.
  const hudCameraMode = useHudStore((s) => s.cameraMode);
  const actionSkillHotkeys = useSkillHotkeyLabels(hudCameraMode);
  const actionLoadoutPack = asAnimPack(getPreset(worldRace, presetForLoadout(selectedLoadout)).animPack);
  const actionWeaponId = useMemo(
    () => inferWeaponTypeId(gear.equipped.mainhand),
    [gear.equipped.mainhand],
  );

  // Live feed — SHIELD/TOME swap slots 2 & 3 only while holding block (F).
  const { data: weaponSkillsDoc, isLoading: isWeaponSkillsLoading, isError: isWeaponSkillsError } = useGrudgeWeaponSkills();
  const offhandMod = offhandModifierKind(gear.equipped.offhand);

  const actionSkills = useMemo(
    () =>
      skillsForEquipped(actionWeaponId, actionLoadoutPack, {
        offhand: gear.equipped.offhand,
        weaponSkillsDoc,
        blocking: blockPreview,
      }),
    [actionWeaponId, actionLoadoutPack, gear.equipped.offhand, weaponSkillsDoc, blockPreview],
  );

  const heroClassId = (character?.classId as ClassId) ?? 'warrior';
  const baseAttrPoints = useMemo(
    () => defaultAttrPointsForEntity(activeEntityId, heroClassId),
    [activeEntityId, heroClassId],
  );
  const attributePoints = attrPointsOverrides[activeEntityId] || baseAttrPoints;

  // Mastery only buffs the EQUIPPED weapon's type — fold in just the active
  // specialization tree (defaults to the first tree until the player picks one).
  const activeMasteryTreeId = activeMasteryTree[activeEntityId] ?? MASTERY_TREES[0].id;
  const masteryBonuses = useMemo(
    () => aggregateMasteryBonusesForTree(masteryAlloc[activeEntityId] ?? {}, activeMasteryTreeId),
    [masteryAlloc, activeEntityId, activeMasteryTreeId],
  );
  const s = useMemo(
    () => calculateStats(attributePoints as Record<string, number>, masteryBonuses),
    [attributePoints, masteryBonuses],
  );

  const entity = useMemo(
    () => resolvePanelEntity(activeEntityId, {
      playerLevel,
      character,
      attrPoints: attributePoints as Record<string, number>,
      derivedStats: s,
    }),
    [activeEntityId, playerLevel, character, attributePoints, s],
  );

  // Sync the class/weapon skill selectors to the active entity on switch.
  // Each character is a single, fixed class — so the class is derived from the
  // entity, never freely chosen, and the combat loadout stays locked to it.
  useEffect(() => {
    const cid = entity.classId;
    setActiveClassId(cid);
    // Keep the combat loadout pinned to this character's class so the 3D world
    // and class-skill views stay consistent. Leave a harvest loadout untouched.
    const cur = usePanelStore.getState().selectedLoadout;
    if (cur.kind === 'class' && cur.classId !== cid) {
      setSelectedLoadout({ kind: 'class', classId: cid });
    }
  }, [activeEntityId, entity.classId, setSelectedLoadout]);

  const totalPointsSpent = Object.values(attributePoints).reduce((a, b) => (a as number) + (b as number), 0) as number;
  const availablePoints = TOTAL_POINTS - totalPointsSpent;
  const cp = calculateCombatPower(s);
  const r = buildRating(cp);
  const t = buildTier(cp);

  function handleAddPoint(id: string) {
    if (availablePoints <= 0) return;
    setAttrPointsOverrides(prev => {
      const currentEntityPts = prev[activeEntityId] || { ...baseAttrPoints };
      return {
        ...prev,
        [activeEntityId]: {
          ...currentEntityPts,
          [id]: (currentEntityPts[id] || 0) + 1
        }
      };
    });
  }

  const hpP = (entity.hp[0] / Math.max(entity.hp[1], 1) * 100).toFixed(1);
  const mpP = (entity.mp[0] / Math.max(entity.mp[1], 1) * 100).toFixed(1);
  const spP = (entity.sp[0] / Math.max(entity.sp[1], 1) * 100).toFixed(1);

  const equippedMainhand = gear.equipped.mainhand;
  const equippedWeaponType = useMemo(
    () => findWeaponType(weaponSkillsDoc, inferWeaponTypeId(equippedMainhand)),
    [weaponSkillsDoc, equippedMainhand],
  );

  const [hoveredSkill, setHoveredSkill] = useState<FlatWeaponSkill | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // ── Equipment derivations (canonical slots, see src/lib/equipmentSlots.ts) ───
  // Read the live, mutable gear (the same store the Equipment tab edits) so the
  // sidebar count + mastery label stay in sync with what's actually worn.
  const equippedCount = useMemo(() => Object.values(gear.equipped).filter(Boolean).length, [gear.equipped]);

  // ── Class skill helpers ─────────────────────────────────────────────────────
  const activeClass = useMemo(() => CLASSES.find(c => c.id === activeClassId) ?? CLASSES[0], [activeClassId]);

  function classSkillUnlocked(tier: typeof activeClass.tiers[number], skillId: string): boolean {
    const skillLevel = entity.kind === 'character'
      ? entity.level
      : Math.min(entity.level, CHARACTER_MAX_LEVEL);
    if (skillLevel < tier.level) return false;
    if (tier.auto) return true;
    const chosen = pickDeterministic(`${activeEntityId}:${activeClass.id}:${tier.level}`, tier.skills.map(sk => sk.id), tier.picks);
    return chosen.has(skillId);
  }

  // ── Quest helpers ───────────────────────────────────────────────────────────
  const entityQuests = questState[activeEntityId] || { tracked: [], claimed: [] };
  function toggleQuestTrack(id: string) {
    setQuestState(prev => {
      const cur = prev[activeEntityId] || { tracked: [], claimed: [] };
      const tracked = cur.tracked.includes(id) ? cur.tracked.filter(q => q !== id) : [...cur.tracked, id];
      return { ...prev, [activeEntityId]: { ...cur, tracked } };
    });
  }
  function claimQuest(id: string) {
    setQuestState(prev => {
      const cur = prev[activeEntityId] || { tracked: [], claimed: [] };
      if (cur.claimed.includes(id)) return prev;
      return { ...prev, [activeEntityId]: { ...cur, claimed: [...cur.claimed, id] } };
    });
  }

  // ── Guild helpers ───────────────────────────────────────────────────────────
  const [guildSearch, setGuildSearch] = useState('');
  const [guildFilter, setGuildFilter] = useState<'all' | 'online'>('all');
  const [guildSort, setGuildSort] = useState<'rank' | 'level' | 'name'>('rank');
  const guildView = useMemo(() => {
    let list = GUILD_MEMBERS.filter(m => m.name.toLowerCase().includes(guildSearch.toLowerCase()));
    if (guildFilter === 'online') list = list.filter(m => m.online);
    list = [...list].sort((a, b) => {
      if (guildSort === 'level') return b.level - a.level;
      if (guildSort === 'name') return a.name.localeCompare(b.name);
      return (RANK_ORDER[a.rank] - RANK_ORDER[b.rank]) || (b.level - a.level);
    });
    return list;
  }, [guildSearch, guildFilter, guildSort]);
  const onlineCount = GUILD_MEMBERS.filter(m => m.online).length;

  const entityEmblemUrl = entityEmblem({ cls: entity.class, race: entity.race, faction: entity.faction });
  const masteryWeapon = gear.equipped.mainhand?.name || 'Unarmed';

  return (
    <div className={`mp-root${isOverlay ? ' mp-overlay' : ''}`}>
      <div className="app">
        {/* TOP BAR */}
        <header className="top-bar">
          <div className="logo">
            <h1 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Swords size={22} /> Grudge Warlords
            </h1>
            <span className="sub">Main Panel{isOverlay ? ' · In World' : ''}</span>
          </div>
          <div className="player-info">
            {isOverlay ? (
              <button
                type="button"
                onClick={onClose}
                title="Close (Esc)"
                className="text-muted hover:text-gold text-xs uppercase tracking-widest mr-4 inline-flex items-center gap-1"
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
              >
                <X size={14} /> Close
              </button>
            ) : (
              <Link href="/" className="text-muted hover:text-gold text-xs uppercase tracking-widest mr-4" style={{ textDecoration: 'none' }}>
                &larr; Return to Codex
              </Link>
            )}
            <div className="resource-bars">
              <div className="res-bar">
                <div className="fill hp" style={{ width: hpP + '%' }}></div><span className="lbl">HP {entity.hp[0]}/{entity.hp[1]}</span>
              </div>
              <div className="res-bar">
                <div className="fill mp" style={{ width: mpP + '%' }}></div><span className="lbl">MP {entity.mp[0]}/{entity.mp[1]}</span>
              </div>
              <div className="res-bar">
                <div className="fill sp" style={{ width: spP + '%' }}></div><span className="lbl">SP {entity.sp[0]}/{entity.sp[1]}</span>
              </div>
            </div>
            <span className="name">{entity.name}</span>
            <span className="lvl">
              Lv.{entity.level}/{entity.maxLevel}
              {entity.kind === 'unit' ? ' Unit' : ''} · {entity.race} {entity.class}
            </span>
          </div>
        </header>

        <div className="entity-strip" style={{ display: 'flex', gap: 6, padding: '0 16px 10px', flexWrap: 'wrap' }}>
          {MP_ENTITY_ORDER.map((id) => {
            const t = UNIT_ENTITIES[id];
            const active = activeEntityId === id;
            const lvl = id === 'player' ? playerLevel : t.level;
            const max = id === 'player' ? 20 : 100;
            const label = id === 'player' ? (character?.name ?? t.name) : t.name;
            return (
              <button
                key={id}
                type="button"
                className={`entity-chip ${active ? 'active' : ''}`}
                onClick={() => setActiveEntityId(id)}
                title={id === 'player' ? 'Your hero (Lv.1–20)' : `Field unit (Lv.1–${max})`}
              >
                <span className="ec-name">{label}</span>
                <span className="ec-lvl">Lv.{lvl}/{max}</span>
                <span className="ec-type">{t.type}</span>
              </button>
            );
          })}
        </div>

        <div className="main-body">
          {/* LEFT: STATS */}
          <aside className="left-col">
            <div className="stat-section">
              <h3>Loadout</h3>
              {(() => {
                // A character has exactly ONE class — show it locked, not a picker.
                const c = CLASS_BY_ID[classIdFor(entity.class)] ?? CLASSES[0];
                const active = selectedLoadout.kind === 'class';
                return (
                  <button
                    title={c.role}
                    onClick={() => setSelectedLoadout({ kind: 'class', classId: c.id })}
                    style={{
                      width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                      padding: '10px 12px', borderRadius: 8, cursor: 'pointer',
                      background: active ? 'linear-gradient(135deg,#241a0c,#160f06)' : 'linear-gradient(135deg,#14100a,#0d0a06)',
                      border: `2px solid ${active ? c.color : '#2a2118'}`,
                      boxShadow: active ? `0 0 10px ${c.color}55` : 'none', transition: '.15s'
                    }}
                  >
                    <img src={classEmblem(c.id)} alt="" style={{ width: 40, height: 40, objectFit: 'contain' }} />
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.2 }}>
                      <span style={{ fontSize: 12, color: active ? c.color : 'var(--gold)', fontFamily: 'var(--font-display)', textTransform: 'uppercase', letterSpacing: .5 }}>{c.name}</span>
                      <span style={{ fontSize: 8, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: .4 }}>{c.role} · Class loadout</span>
                    </div>
                  </button>
                );
              })()}
              {(() => {
                const active = selectedLoadout.kind === 'harvest';
                return (
                  <button
                    title="Non-combat gathering loadout — no class skills"
                    onClick={() => setSelectedLoadout({ kind: 'harvest', toolId: BARE_HAND_TOOL.id })}
                    style={{
                      width: '100%', marginTop: 6, padding: '8px 10px', borderRadius: 8, cursor: 'pointer',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
                      background: active ? 'linear-gradient(135deg,#13240c,#0c1606)' : 'linear-gradient(135deg,#14100a,#0d0a06)',
                      border: `2px solid ${active ? '#6fae3a' : '#2a2118'}`,
                      boxShadow: active ? '0 0 10px #6fae3a55' : 'none', transition: '.15s'
                    }}
                  >
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', color: active ? '#9bd66a' : 'var(--muted)' }}>
                      {HARVEST_LOADOUT.map((t) => {
                        const Ico = harvestToolIcon(t);
                        return <Ico key={t.id} size={16} />;
                      })}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1.2 }}>
                      <span style={{ fontSize: 11, color: active ? '#9bd66a' : 'var(--gold)', fontFamily: 'var(--font-display)', textTransform: 'uppercase', letterSpacing: .6 }}>Unarmed / Harvest</span>
                      <span style={{ fontSize: 8, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: .4 }}>Gathering set</span>
                    </div>
                  </button>
                );
              })()}

              {/* 3D World: race + launch — the loadout above builds onto this live character */}
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #2a2118' }}>
                <div style={{ fontSize: 9, color: 'var(--muted)', fontFamily: 'var(--font-display)', textTransform: 'uppercase', letterSpacing: .6, marginBottom: 6 }}>
                  3D World — Race
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {RACE_IDS.map((id) => {
                    const active = worldRace === id;
                    return (
                      <button
                        key={id}
                        onClick={() => setWorldRace(id)}
                        style={{
                          padding: '3px 7px', borderRadius: 6, cursor: 'pointer', fontSize: 9,
                          fontFamily: 'var(--font-display)', textTransform: 'uppercase', letterSpacing: .3,
                          background: active ? 'linear-gradient(135deg,#241a0c,#160f06)' : '#14100a',
                          border: `1px solid ${active ? 'var(--gold)' : '#2a2118'}`,
                          color: active ? 'var(--gold)' : 'var(--muted)', transition: '.15s',
                        }}
                      >
                        {RACE_ASSETS[id].name}
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const wp = getPreset(worldRace, presetForLoadout(selectedLoadout));
                  return (
                    <Link
                      href="/world"
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                        width: '100%', marginTop: 8, padding: '9px 10px', borderRadius: 8,
                        textDecoration: 'none', cursor: 'pointer',
                        background: 'linear-gradient(135deg,#2a1d0a,#1a1206)',
                        border: `2px solid ${wp.color}`, boxShadow: `0 0 12px ${wp.color}55`,
                        color: 'var(--gold)', fontFamily: 'var(--font-display)',
                        textTransform: 'uppercase', letterSpacing: .8, fontSize: 12,
                      }}
                    >
                      <Swords size={16} /> Load in 3D World
                    </Link>
                  );
                })()}
              </div>
            </div>
            <div className="char-preview">
              <div className="char-silhouette" style={{ flexDirection: 'column', gap: 6 }}>
                <Emblem url={entityEmblemUrl} size={88} />
                <div style={{ fontSize: 10, color: 'var(--muted)', textAlign: 'center', fontFamily: 'var(--font-display)', textTransform: 'uppercase', letterSpacing: 1 }}>
                  {entity.race} {entity.class}
                </div>
              </div>
            </div>
            <div className="stat-section">
              <h3>Attributes</h3>
              {ATTR_META.map(a => {
                const v = attributePoints[a.id] || 0;
                return (
                  <div className="stat-row" key={a.id}>
                    <span className="k" style={{ color: a.color, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <AttrIcon id={a.id} icon={a.icon} color={a.color} size={16} /> {a.id}
                    </span>
                    <span className="v">{v as number}</span>
                  </div>
                );
              })}
            </div>
            <div className="stat-section">
              <h3>Combat Stats</h3>
              {['health', 'mana', 'stamina', 'damage', 'defense', 'criticalChance', 'block', 'accuracy', 'resistance', 'movementSpeed'].map(k => (
                <div className="stat-row" key={k}>
                  <span className="k">{STAT_LABELS[k as keyof typeof STAT_LABELS]}</span>
                  <span className="v">{fmtStat(k, s[k])}</span>
                </div>
              ))}
            </div>
            <div className="stat-section">
              <h3>Progression</h3>
              <div className="stat-row"><span className="k">Attr Pts</span><span className={`v ${availablePoints > 0 ? 'green' : ''}`}>{availablePoints}</span></div>
              <div className="stat-row"><span className="k">Equipped</span><span className="v">{equippedCount} / {ALL_SLOT_IDS.length}</span></div>
              <div className="stat-row"><span className="k">Mastery</span><span className="v" style={{ fontSize: 11 }}>{masteryWeapon}</span></div>
            </div>
            <div className="stat-section">
              <h3>Build Summary</h3>
              <div className="stat-row"><span className="k">Combat Power</span><span className="v" style={{ color: 'var(--gold)' }}>{cp.toLocaleString()}</span></div>
              <div className="stat-row"><span className="k">Tier</span><span className="v" style={{ color: t.color }}>{t.name}</span></div>
              <div className="stat-row"><span className="k">Rating</span><span className="v" style={{ color: r.color, fontWeight: 700 }}>{r.letter}</span></div>
            </div>
          </aside>

          {/* CENTER: TABBED CONTENT */}
          <main className="center-col">
            <nav className="tab-strip">
              {TABS.map(tb => (
                <button
                  key={tb.id}
                  className={`tab-btn ${tb.id === activeTab ? 'active' : ''}`}
                  onClick={() => setActiveTab(tb.id)}
                >
                  {tb.label}
                </button>
              ))}
            </nav>
            <div className="content-area">
              {activeTab === 'equipment' && (() => {
                const wornCount = Object.values(gear.equipped).filter(Boolean).length;
                return (
                  <>
                    <div className="section-title">Equipment Loadout</div>
                    <EquipmentLoadout showBag={false} onOpenSkillTree={() => setActiveTab('classSkill')} />
                    <div className="section-title" style={{ marginTop: 20 }}>Equipped Set Bonuses</div>
                    <div style={{ padding: 12, background: 'linear-gradient(135deg,#1e1510,#160e08)', border: '1px solid var(--border-dim)', borderRadius: 10 }}>
                      {wornCount > 0 ? (
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                          <strong style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>Loadout ({wornCount}/{ALL_SLOT_IDS.length}):</strong>
                          {' '}+{wornCount * 3} armor, +{Math.floor(wornCount * 1.5)}% block, +{wornCount}% CC resistance from worn gear.
                        </div>
                      ) : (
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>No gear equipped — equip items from your bag to gain set bonuses.</div>
                      )}
                    </div>
                  </>
                );
              })()}

              {activeTab === 'attributes' && (
                <>
                  <div className="section-title">Character Attributes</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 12 }}>
                    Spent: <span style={{ color: 'var(--gold)', fontFamily: 'var(--font-mono)' }}>{totalPointsSpent} / {TOTAL_POINTS}</span>
                    {' · '}Available: <span style={{ color: availablePoints > 0 ? 'var(--green)' : 'var(--muted)', fontFamily: 'var(--font-mono)' }}>{availablePoints}</span>
                  </div>
                  <div className="attr-grid">
                    {ATTR_META.map(a => {
                      const v = attributePoints[a.id] || 0;
                      return (
                        <div className="attr-card" style={{ borderColor: a.color + '33' }} key={a.id}>
                          <div className="attr-icon" style={{ borderColor: a.color + '66', color: a.color }}>
                            <AttrIcon id={a.id} icon={a.icon} color={a.color} size={30} />
                          </div>
                          <div className="attr-info" style={{ flex: 1, minWidth: 0 }}>
                            <div className="name" style={{ color: a.color }}>{a.id}</div>
                            <div className="val">{v as number}</div>
                            <div className="desc">{a.desc}</div>
                          </div>
                          <button className="attr-btn" onClick={() => handleAddPoint(a.id)} disabled={availablePoints <= 0} title="Add point">+</button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="section-title" style={{ marginTop: 18 }}>Quick Preview</div>
                  <div style={{ padding: 12, background: 'linear-gradient(135deg,#1e1510,#160e08)', border: '1px solid var(--border-dim)', borderRadius: 10, fontSize: 12, color: 'var(--muted)', lineHeight: 1.6 }}>
                    Tactics multiplies all non-resource stats by <span style={{ color: 'var(--cyan)', fontFamily: 'var(--font-mono)' }}>{((attributePoints.Tactics as number || 0) * 0.5).toFixed(1)}%</span>.
                    Switch to <strong style={{ color: 'var(--gold)' }}>Derived Stats</strong> to see the full 37-stat breakdown.
                  </div>
                </>
              )}

              {activeTab === 'derived' && (
                <>
                  <div className="section-title">Derived Stats <span style={{ fontSize: 10, color: 'var(--muted)', marginLeft: 8 }}>37 stats</span></div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12, marginBottom: 16 }}>
                    <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                      <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Combat Power</div>
                      <div style={{ fontSize: 28, color: 'var(--gold)', fontFamily: 'var(--font-display)', fontWeight: 700 }}>{cp.toLocaleString()}</div>
                      <div style={{ fontSize: 11, color: t.color }}>{t.name}</div>
                    </div>
                    <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                      <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Rating</div>
                      <div style={{ fontSize: 28, color: r.color, fontFamily: 'var(--font-display)', fontWeight: 700 }}>{r.letter}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>Build grade</div>
                    </div>
                    <div className="card" style={{ padding: 14, textAlign: 'center' }}>
                      <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1 }}>Points Allocated</div>
                      <div style={{ fontSize: 28, color: 'var(--green)', fontFamily: 'var(--font-display)', fontWeight: 700 }}>{totalPointsSpent}/{TOTAL_POINTS}</div>
                      <div style={{ fontSize: 11, color: 'var(--muted)' }}>8 attributes</div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))', gap: 8 }}>
                    {Object.keys(STAT_LABELS).map(k => (
                      <div key={k} style={{ padding: '10px 12px', background: 'linear-gradient(135deg,#1e1510,#160e08)', border: '1px solid var(--border-dim)', borderRadius: 8 }}>
                        <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: .8 }}>{STAT_LABELS[k as keyof typeof STAT_LABELS]}</div>
                        <div style={{ fontSize: 15, color: 'var(--gold)', fontFamily: 'var(--font-mono)', fontWeight: 700, marginTop: 2 }}>{fmtStat(k, s[k])}</div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {activeTab === 'classSkill' && (
                <>
                  <div className="section-title">
                    Class Skill Tree
                    <span className={`class-badge ${activeClass.id}`} style={{ marginLeft: 10 }}>{activeClass.name}</span>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 12 }}>
                    <span style={{ color: activeClass.color, fontFamily: 'var(--font-display)' }}>{activeClass.role}</span> · {entity.name} is a {activeClass.name} — unlocks gated by level (Lv.{entity.level}/{entity.maxLevel})
                  </div>
                  {activeClass.tiers.map((tier, ti) => (
                    <div className="skill-tier" key={ti}>
                      <div className="tier-label">
                        {tier.label} · Lv.{tier.level} {tier.auto ? '(auto)' : `(pick ${tier.picks})`}
                        {entity.level < tier.level && (
                          <span style={{ color: 'var(--red)', marginLeft: 8, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Lock size={11} /> locked
                          </span>
                        )}
                      </div>
                      <div className="skill-grid">
                        {tier.skills.map((sk, si) => {
                          const unlocked = classSkillUnlocked(tier, sk.id);
                          return (
                            <div className={`skill-node ${unlocked ? 'unlocked' : 'locked'}`} key={si}>
                              <div className="sk-icon" style={{ color: unlocked ? activeClass.color : 'var(--dim)' }}>
                                {unlocked ? <SkillIcon name={sk.label} size={18} /> : <Lock size={16} />}
                              </div>
                              <div>
                                <div className="sk-name">{sk.label}</div>
                                <div className="sk-desc">{sk.description}</div>
                                <div className="sk-meta">
                                  {sk.cooldown != null && <span className="chip buff">CD {sk.cooldown}s</span>}
                                  {sk.effects.map(ef => <span key={ef} className="chip dmg">{ef.split('.').pop()}</span>)}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </>
              )}

              {activeTab === 'mastery' && (
                <MasteryTree entityId={activeEntityId} level={entity.level} kind={entity.kind} />
              )}

              {activeTab === 'skillTree' && (
                <WeaponSkillsFeed equippedWeapon={gear.equipped.mainhand?.name} />
              )}

              {activeTab === 'craft' && <QuickCraft />}

              {activeTab === 'quest' && (() => {
                const tracked = entityQuests.tracked.length;
                return (
                  <>
                    <div className="section-title">
                      Active Quests
                      <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>Tracked: {tracked}/{SAMPLE_QUESTS.length}</span>
                    </div>
                    {SAMPLE_QUESTS.map((q) => {
                      const isTracked = entityQuests.tracked.includes(q.id);
                      const isClaimed = entityQuests.claimed.includes(q.id);
                      const complete = q.progress >= 100;
                      return (
                        <div className="quest-card" key={q.id} style={isTracked ? { borderColor: 'var(--gold)' } : undefined}>
                          <div className="q-title" style={{ display: 'flex', alignItems: 'center' }}>
                            {q.title}
                            <button className="tree-btn" style={{ marginLeft: 'auto', padding: '2px 8px' }} onClick={() => toggleQuestTrack(q.id)}>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <Star size={12} fill={isTracked ? 'currentColor' : 'none'} /> {isTracked ? 'Tracked' : 'Track'}
                              </span>
                            </button>
                          </div>
                          <div className="q-desc">{q.desc}</div>
                          <div className="q-progress"><div className="q-fill" style={{ width: q.progress + '%' }}></div></div>
                          <div className="q-reward" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span>Reward: {q.reward}</span>
                            {complete && (
                              isClaimed
                                ? <span style={{ marginLeft: 'auto', color: 'var(--green)', fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}><Check size={12} /> Claimed</span>
                                : <button className="craft-btn" style={{ marginLeft: 'auto', padding: '4px 12px', fontSize: 11 }} onClick={() => claimQuest(q.id)}>Claim Reward</button>
                            )}
                            {!complete && <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>{q.progress}%</span>}
                          </div>
                        </div>
                      );
                    })}
                  </>
                );
              })()}

              {activeTab === 'guild' && (
                <>
                  <div className="section-title">Guild <span style={{ fontSize: 10, color: 'var(--muted)', marginLeft: 8 }}>Unit levels (max Lv.100)</span></div>
                  <div className="guild-header">
                    <div className="guild-crest"><Swords size={28} /></div>
                    <div className="guild-info">
                      <div className="gname">Grudge Warlords</div>
                      <div className="gmaster">Warlord: Racalvin</div>
                      <div className="gcap">Members: {GUILD_MEMBERS.length} / 50 · <span style={{ color: 'var(--green)' }}>{onlineCount} online</span></div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0', flexWrap: 'wrap' }}>
                    <input
                      value={guildSearch}
                      onChange={e => setGuildSearch(e.target.value)}
                      placeholder="Search members…"
                      style={{ flex: 1, minWidth: 140, background: 'var(--panel2)', border: '1px solid var(--border-dim)', color: 'var(--text)', fontSize: 12, padding: '6px 10px', borderRadius: 6, outline: 'none' }}
                    />
                    <button className={`tree-btn ${guildFilter === 'all' ? 'active' : ''}`} onClick={() => setGuildFilter('all')}>All</button>
                    <button className={`tree-btn ${guildFilter === 'online' ? 'active' : ''}`} onClick={() => setGuildFilter('online')}>Online</button>
                    <select value={guildSort} onChange={e => setGuildSort(e.target.value as any)} style={{ background: 'var(--panel2)', border: '1px solid var(--border-dim)', color: 'var(--gold)', fontSize: 11, padding: '6px 8px', borderRadius: 6, outline: 'none', cursor: 'pointer' }}>
                      <option value="rank">Sort: Rank</option>
                      <option value="level">Sort: Level</option>
                      <option value="name">Sort: Name</option>
                    </select>
                  </div>
                  <div className="member-list">
                    {guildView.map((m) => (
                      <div className="member-row" key={m.id}>
                        <div className={`member-dot ${m.online ? 'online' : 'offline'}`}></div>
                        <span className="member-name">{m.name}</span>
                        <span className="member-lvl">Lv.{m.level}</span>
                        <span className="member-rank">{m.rank}</span>
                      </div>
                    ))}
                    {guildView.length === 0 && <div style={{ fontSize: 11, color: 'var(--muted)', padding: 12, textAlign: 'center' }}>No members match.</div>}
                  </div>
                </>
              )}
            </div>
          </main>

          {/* RIGHT: INVENTORY / SKILLS */}
          <aside className="right-col">
            <div className="rcol-mode-bar" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {rcolMode === 'inv' ? <Backpack size={14} /> : <Zap size={14} />}
              <KitTabs
                tabs={[{ id: 'inv', label: 'Inventory' }, { id: 'skills', label: 'Skills' }]}
                active={rcolMode}
                onChange={(id) => setRcolMode(id as 'inv' | 'skills')}
              />
            </div>

            <div style={{ display: rcolMode === 'inv' ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              <div className="inv-header">
                <h3>{entity.name} — Inventory</h3>
                <span className="gold-display" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} title="In-game gold (demo)">
                  <Coins size={14} /> {(entity.gold || 0).toLocaleString()}
                </span>
              </div>
              <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 10 }}>
                <InventoryBag showTrash />
              </div>
            </div>

            <div style={{ display: rcolMode === 'skills' ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0, overflowY: 'auto', padding: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div style={{ fontSize: 9, color: 'var(--dim)', textTransform: 'uppercase', letterSpacing: 1.5, fontFamily: 'var(--font-display)' }}>
                  9 Skill Slots
                </div>
                {equippedMainhand ? (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }} title={`Skills for your equipped weapon: ${equippedMainhand.name}`}>
                    <Swords size={12} className="text-amber-300/70" style={{ flexShrink: 0 }} />
                    <span style={{ fontSize: 10, color: 'var(--gold)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {equippedMainhand.name}
                    </span>
                    {equippedWeaponType && (
                      <span style={{ fontSize: 8, color: 'var(--dim)', textTransform: 'uppercase', letterSpacing: 1, fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                        {equippedWeaponType.name}
                      </span>
                    )}
                  </div>
                ) : (
                  <span style={{ fontSize: 10, color: 'var(--muted)', fontFamily: 'var(--font-display)' }}>No weapon equipped</span>
                )}
              </div>

              {isWeaponSkillsError && (
                <div style={{ fontSize: 10, color: 'var(--red)', padding: 8, border: '1px solid var(--red)', borderRadius: 4, background: 'rgba(212,80,80,0.1)', marginBottom: 8 }}>
                  Failed to load weapon skills.
                </div>
              )}

              {!isWeaponSkillsLoading && !isWeaponSkillsError && !equippedMainhand && (
                <div style={{ fontSize: 10, color: 'var(--muted)', padding: 8, marginBottom: 8, lineHeight: 1.5 }}>
                  Equip a weapon in the <strong style={{ color: 'var(--gold)' }}>Equipment</strong> tab to see its skills here.
                </div>
              )}

              {!isWeaponSkillsLoading && !isWeaponSkillsError && equippedMainhand && !equippedWeaponType && (
                <div style={{ fontSize: 10, color: 'var(--muted)', padding: 8, marginBottom: 8, lineHeight: 1.5 }}>
                  No weapon skills for <strong style={{ color: 'var(--gold)' }}>{equippedMainhand.name}</strong>.
                </div>
              )}

              {offhandMod && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8, fontSize: 10, color: 'var(--muted)', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={blockPreview}
                    onChange={(e) => setBlockPreview(e.target.checked)}
                  />
                  Preview shield/tome slots 2–3 (hold-block coupling)
                </label>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                {(() => {
                  if (isWeaponSkillsLoading) {
                    return Array.from({ length: 9 }, (_, i) => (
                      <div key={`skel-${i}`} style={{
                        aspectRatio: 1, background: 'linear-gradient(135deg,#1a0f08,#0f0805)',
                        border: '2px solid #2a1a0a', borderRadius: 8, opacity: 0.5
                      }} />
                    ));
                  }

                  const liveGrid = weaponSkillGridCoupled(
                    weaponSkillsDoc,
                    equippedWeaponType,
                    gear.equipped.offhand,
                    9,
                    !!offhandMod && blockPreview,
                  );
                  return liveGrid.map((sk, i) => {
                    const coupledSlot = offhandMod && (i === 1 || i === 2);
                    if (!sk) {
                      return (
                        <div key={`empty-${i}`} style={{
                          aspectRatio: 1, background: 'linear-gradient(135deg,#1a0f08,#0f0805)',
                          border: '2px solid #2a1a0a', borderRadius: 8, position: 'relative'
                        }}>
                          <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 8, color: '#555', fontFamily: 'var(--font-mono)' }}>{i + 1}</span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={`live-${i}`}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setTooltipPos({ x: rect.left - 270, y: rect.top });
                          setHoveredSkill(sk);
                        }}
                        onMouseLeave={() => setHoveredSkill(null)}
                        style={{
                          aspectRatio: 1, background: 'linear-gradient(135deg,#1a2808,#122008)',
                          border: '2px solid #3a5820', borderRadius: 8,
                          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', transition: '.15s', position: 'relative', overflow: 'hidden',
                          boxShadow: '0 0 8px rgba(58,88,32,.4)'
                        }}
                      >
                        <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 8, color: '#555', fontFamily: 'var(--font-mono)' }}>{i + 1}</span>
                        {coupledSlot && (
                          <span style={{ position: 'absolute', top: 2, right: 3, fontSize: 7, color: '#9bd66a', fontFamily: 'var(--font-mono)', fontWeight: 700 }}>F</span>
                        )}
                        <img src={grudgeAssetUrl(sk.icon)} alt="" style={{ width: 28, height: 28, objectFit: 'contain' }} />
                        <span style={{ fontSize: 7, color: '#888', textAlign: 'center', fontFamily: 'var(--font-display)', textTransform: 'uppercase', letterSpacing: .3, padding: '0 3px', lineHeight: 1.2, marginTop: 2 }}>{sk.name}</span>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>
          </aside>
        </div>

        {/* BOTTOM: ACTION BAR (shared with Game HUD + 3D world) */}
        <footer className="bottom-bar">
          <ActionBar
            size={50}
            slots={Array.from({ length: SKILL_SLOT_COUNT }, (_, i) => {
              const sk = actionSkills[i];
              const cost = sk?.cost;
              const costN = cost?.mana ?? cost?.stamina ?? 0;
              return {
                id: `skill_${i + 1}`,
                Icon: sk
                  ? worldSkillIcon(sk.id, sk.label, sk.icon, sk.iconPath, sk.animKey)
                  : Zap,
                hotkey: actionSkillHotkeys[i] ?? String(i + 1),
                empty: !sk,
                cost: costN > 0 ? { value: costN, kind: cost?.mana ? 'mana' : 'stamina' } : null,
                tooltip: sk ? `${sk.label} — ${sk.damage} ${sk.damageType}\n${isOverlay ? 'Cast in world' : 'Click to cast in /world'}` : undefined,
                onActivate: sk ? (isOverlay ? undefined : () => setLocation('/world')) : undefined,
              };
            })}
          />
        </footer>
      </div>

      {hoveredSkill && (
        <div className="tooltip show" style={{ left: tooltipPos.x, top: tooltipPos.y }}>
          <div className="tt-name">{hoveredSkill.name}</div>
          <div className="tt-type">Tier {hoveredSkill.tier} • {hoveredSkill.slotLabel}</div>
          {hoveredSkill.damage !== null && <div style={{ fontSize: 10, color: '#ff8b95', marginTop: 4 }}>Damage: {hoveredSkill.damage}{hoveredSkill.damageType ? ` (${hoveredSkill.damageType})` : ''}</div>}
          {hoveredSkill.cooldown !== null && <div style={{ fontSize: 10, color: '#84b2ff', marginTop: 2 }}>Cooldown: {hoveredSkill.cooldown}s</div>}
          {hoveredSkill.castTime !== null && <div style={{ fontSize: 10, color: '#9fd3a0', marginTop: 2 }}>Cast: {hoveredSkill.castTime === 0 ? 'Instant' : `${hoveredSkill.castTime}s`}</div>}
          {hoveredSkill.range !== null && <div style={{ fontSize: 10, color: '#d6c98a', marginTop: 2 }}>Range: {hoveredSkill.range}</div>}
          <div className="tt-desc">{hoveredSkill.description}</div>
          {hoveredSkill.effects && hoveredSkill.effects.length > 0 && (
            <div style={{ marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {hoveredSkill.effects.map((ef: string, i: number) => (
                <span key={i} style={{ fontSize: 8, background: '#a87ddb22', color: '#a87ddb', border: '1px solid #a87ddb55', borderRadius: 4, padding: '1px 4px', textTransform: 'uppercase' }}>{ef}</span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Legacy /panel route — opens the overlay in the 3D world. */
export default function Panel() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    usePanelStore.getState().setMainPanelOpen(true);
    setLocation('/world?panel=open');
  }, [setLocation]);
  return null;
}
