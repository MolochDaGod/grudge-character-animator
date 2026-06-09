import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'wouter';
import {
  Swords, Coins, Trash2, Check, Lock, Star, Backpack, Zap, ArrowRight, Hexagon, Hammer, Loader2, Ban
} from 'lucide-react';
import '../styles/mainpanel.css';
import {
  MP_ENTITIES,
  TOTAL_POINTS,
  ATTR_META,
  STAT_LABELS,
  TABS,
  EQUIP_SLOTS,
  INVENTORY_ITEMS,
  HOTBAR,
  SAMPLE_QUESTS,
  SAMPLE_UPGRADES,
  GUILD_MEMBERS,
  RANK_ORDER,
  RARITY_COLOR,
  getEquipment,
} from './PanelData';
import { useFoundry } from './foundry/foundryStore';
import { RECIPES as FOUNDRY_RECIPES, resourceIcon } from './foundry/foundryData';
import { professionEmblem } from '@/lib/itemIcons';
import {
  useGrudgeWeaponSkills,
  useGrudgeMasterWeapons,
  allWeaponTypes,
  weaponSkillGrid,
  grudgeAssetUrl,
  GrudgeWeaponType,
  FlatWeaponSkill
} from '@/lib/grudge-api';
import { resolveLoadout } from '@/lib/equipmentResolver';
import {
  CLASSES,
  CLASS_BY_ID,
  WEAPON_SKILL_TREES,
  BARE_HAND_TOOL,
  type ClassId,
  type WeaponType
} from '@workspace/game-content';
import { HARVEST_LOADOUT } from '@/lib/harvestLoadout';
import { RACE_IDS, RACE_ASSETS, getPreset } from '@workspace/character-kit';
import { presetForLoadout } from '@/lib/loadoutPreset';
import { KitTabs, Slot, KitTooltip, RARITY, type Rarity } from '@/components/kit';
import { entityEmblem, classEmblem } from '@/lib/emblems';
import { pickDeterministic } from '@/lib/usePersisted';
import { usePanelStore } from '@/state/panelStore';
import { ItemIcon, SkillIcon, ATTR_FALLBACK_ICON, harvestToolIcon, SLOT_ICON } from '@/lib/itemIcons';
import { calculateStats, calculateCombatPower, buildRating, buildTier, fmtStat } from '@/lib/characterStats';
import { LEFT_SLOT_IDS, RIGHT_SLOT_IDS, ALL_SLOT_IDS } from '@/lib/equipmentSlots';

const CDN = 'https://molochdagod.github.io/ObjectStore';
const ICON = (p: string | null | undefined) => p ? CDN + '/' + String(p).replace(/^\//, '') : '';

/** Gear/item icon — supplied art with a lucide vector fallback (never emoji). */
function IconImg({ path, name, size = 40 }: { path: string | null | undefined; name: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (path && !failed) {
    return (
      <img
        src={ICON(path)}
        alt=""
        style={{ width: '100%', height: '100%', objectFit: 'contain', padding: '4px' }}
        onError={() => setFailed(true)}
      />
    );
  }
  return <ItemIcon name={name} size={Math.round(size * 0.6)} />;
}

const CRAFT_TIER_COLORS: Record<number, string> = { 0: '#9ca3af', 1: '#22c55e' };

function iconHTML(path: string | null | undefined, name: string, size: number = 40) {
  return <IconImg path={path} name={name} size={size} />;
}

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

/** Empty equipment slot placeholder — a dim lucide silhouette of the slot type. */
function EmptySlotIcon({ slotId, size = 22 }: { slotId: string; size?: number }) {
  const Cmp = SLOT_ICON[slotId as keyof typeof SLOT_ICON] ?? Hexagon;
  return <Cmp size={size} className="text-stone-600" />;
}

/** Normalise an arbitrary rarity string to the kit's Rarity union. */
function toRarity(r: string | null | undefined): Rarity | undefined {
  const k = String(r ?? '').toLowerCase();
  return (k in RARITY ? (k as Rarity) : undefined);
}

const CLASS_NAME_TO_ID: Record<string, ClassId> = {
  Warrior: 'warrior', Mage: 'mage', Ranger: 'ranger', Worge: 'worge', Beast: 'worge'
};

function classIdFor(name: string): ClassId {
  return CLASS_NAME_TO_ID[name] ?? 'warrior';
}

const WEAPON_NAME_TO_TYPE: Record<string, WeaponType> = {
  SWORD: 'sword', AXE: 'axe', HAMMER: 'hammer', MACE: 'mace', STAFF: 'staff',
  BOW: 'bow', SPEAR: 'spear', DAGGER: 'dagger', SHIELD: 'shield', PICK: 'pick'
};

/** Weapon tree rank → required character level. */
function weaponRankLevel(rank: number) {
  return (rank - 1) * 5 + 1;
}

export default function Panel() {
  // ── Ephemeral UI state (stays local) ────────────────────────────────────────
  const [rcolMode, setRcolMode] = useState<'inv' | 'skills'>('inv');
  const [activeTab, setActiveTab] = useState<string>('equipment');
  const [activeClassId, setActiveClassId] = useState<ClassId>('warrior');
  const [activeWeaponType, setActiveWeaponType] = useState<WeaponType>('sword');

  // ── Durable domain state (single typed zustand persist store) ────────────────
  const activeEntityId = usePanelStore((s) => s.activeEntityId);
  const setActiveEntityId = usePanelStore((s) => s.setActiveEntityId);
  const attrPointsOverrides = usePanelStore((s) => s.attrOverrides);
  const setAttrPointsOverrides = usePanelStore((s) => s.setAttrOverrides);
  const questState = usePanelStore((s) => s.questState);
  const setQuestState = usePanelStore((s) => s.setQuestState);
  const upgradeLevels = usePanelStore((s) => s.upgradeLevels);
  const setUpgradeLevels = usePanelStore((s) => s.setUpgradeLevels);
  const selectedLoadout = usePanelStore((s) => s.selectedLoadout);
  const setSelectedLoadout = usePanelStore((s) => s.setSelectedLoadout);
  const worldRace = usePanelStore((s) => s.race);
  const setWorldRace = usePanelStore((s) => s.setRace);

  const entity = MP_ENTITIES[activeEntityId];
  const attributePoints = attrPointsOverrides[activeEntityId] || entity.attrPoints;
  const equipment = getEquipment(activeEntityId);

  // Sync the class/weapon skill selectors to the active entity on switch.
  // Each character is a single, fixed class — so the class is derived from the
  // entity, never freely chosen, and the combat loadout stays locked to it.
  useEffect(() => {
    const cid = classIdFor(entity.class);
    setActiveClassId(cid);
    // Keep the combat loadout pinned to this character's class so the 3D world
    // and class-skill views stay consistent. Leave a harvest loadout untouched.
    const cur = usePanelStore.getState().selectedLoadout;
    if (cur.kind === 'class' && cur.classId !== cid) {
      setSelectedLoadout({ kind: 'class', classId: cid });
    }
    const wt = WEAPON_NAME_TO_TYPE[String(entity.equippedWeapon || '').toUpperCase()];
    if (wt && WEAPON_SKILL_TREES.some(t => t.type === wt)) setActiveWeaponType(wt);
    else setActiveWeaponType(WEAPON_SKILL_TREES[0].type);
  }, [activeEntityId]);

  const totalPointsSpent = Object.values(attributePoints).reduce((a, b) => (a as number) + (b as number), 0) as number;
  const availablePoints = TOTAL_POINTS - totalPointsSpent;

  const s = calculateStats(attributePoints as Record<string, number>);
  const cp = calculateCombatPower(s);
  const r = buildRating(cp);
  const t = buildTier(cp);

  function handleAddPoint(id: string) {
    if (availablePoints <= 0) return;
    setAttrPointsOverrides(prev => {
      const currentEntityPts = prev[activeEntityId] || { ...entity.attrPoints };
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

  // Live weapon skills API (right-column Skills grid)
  const { data: weaponSkillsDoc, isLoading: isWeaponSkillsLoading, isError: isWeaponSkillsError } = useGrudgeWeaponSkills();

  const entityWeapons = useMemo(() => {
    if (!weaponSkillsDoc) return [];
    return allWeaponTypes(weaponSkillsDoc);
  }, [weaponSkillsDoc]);

  const [selectedWeaponId, setSelectedWeaponId] = useState<string>('');

  useEffect(() => {
    const equipped = entity?.equippedWeapon as string | undefined;
    const next = equipped && entityWeapons.some(w => w.id === equipped)
      ? equipped
      : (entityWeapons[0]?.id ?? '');
    setSelectedWeaponId(next);
  }, [activeEntityId, entityWeapons]);

  const activeApiWeapon = useMemo(() => {
    if (!weaponSkillsDoc || entityWeapons.length === 0) return undefined;
    const found = entityWeapons.find(w => w.id === selectedWeaponId);
    if (found) return found;
    return entityWeapons[0];
  }, [weaponSkillsDoc, entityWeapons, selectedWeaponId]);

  const [hoveredSkill, setHoveredSkill] = useState<FlatWeaponSkill | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // ── Equipment derivations (canonical slots, see src/lib/equipmentSlots.ts) ───
  const slotMeta = useMemo(() => Object.fromEntries(EQUIP_SLOTS.map(sl => [sl.id, sl])), []);
  const equippedCount = useMemo(() => Object.values(equipment).filter(Boolean).length, [equipment]);

  // Live Grudge Studio weapon roster — gives equipped weapons their real uuid,
  // tier and per-item icon; armour/jewelry fall back to deterministic ids.
  const { data: masterWeaponsDoc } = useGrudgeMasterWeapons();
  const studioLoadout = useMemo(
    () => resolveLoadout(
      `${entity.race}:${entity.class}:${entity.name}`,
      equipment,
      masterWeaponsDoc,
    ),
    [entity, equipment, masterWeaponsDoc],
  );

  function EquipCell({ slotId, size = 54, big = false }: { slotId: string; size?: number; big?: boolean }) {
    const meta = slotMeta[slotId];
    const r = studioLoadout.items[slotId];
    const rcol = r
      ? (r.source === 'grudge-studio' && r.accent ? r.accent : (RARITY_COLOR[r.rarity] || 'var(--border)'))
      : 'var(--border-dim)';
    const tierTxt = r?.tierLabel ? `${r.tierLabel} (T${r.tier})` : (r ? r.rarity : '');
    const srcTxt = r ? (r.source === 'grudge-studio' ? ' · Grudge Studio' : '') : '';
    return (
      <div
        className={big ? 'eq-slot eq-weapon' : 'eq-slot'}
        title={r ? `${r.name} · ${tierTxt}${srcTxt}\n${r.uuid}` : `${meta?.label} — empty`}
        style={{
          width: big ? 84 : 72,
          height: big ? 84 : 72,
          borderColor: r ? rcol + '99' : 'var(--border-dim)',
          boxShadow: r ? `inset 0 0 10px ${rcol}22` : 'none',
          opacity: r ? 1 : 0.55
        }}
      >
        <div style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {r ? iconHTML(r.iconPath, r.name, size) : <EmptySlotIcon slotId={slotId} size={Math.round(size * 0.42)} />}
        </div>
        <span className="cat">{meta?.label}</span>
      </div>
    );
  }

  // ── Class skill helpers ─────────────────────────────────────────────────────
  const activeClass = useMemo(() => CLASSES.find(c => c.id === activeClassId) ?? CLASSES[0], [activeClassId]);

  function classSkillUnlocked(tier: typeof activeClass.tiers[number], skillId: string): boolean {
    if (entity.level < tier.level) return false;
    if (tier.auto) return true;
    const chosen = pickDeterministic(`${activeEntityId}:${activeClass.id}:${tier.level}`, tier.skills.map(sk => sk.id), tier.picks);
    return chosen.has(skillId);
  }

  // ── Weapon skill (center tab) helpers ───────────────────────────────────────
  const activeWeaponTree = useMemo(
    () => WEAPON_SKILL_TREES.find(w => w.type === activeWeaponType) ?? WEAPON_SKILL_TREES[0],
    [activeWeaponType]
  );
  const weaponRanks = useMemo(() => {
    const ranks = Array.from(new Set(activeWeaponTree.nodes.map(n => n.rank))).sort((a, b) => a - b);
    return ranks.map(rank => ({ rank, nodes: activeWeaponTree.nodes.filter(n => n.rank === rank) }));
  }, [activeWeaponTree]);

  // ── Crafting (shared with the Foundry — player tiers T0→T1 only) ─────────────
  const foundry = useFoundry();
  const [craftProf, setCraftProf] = useState<string>('All');
  const [panelRecipeId, setPanelRecipeId] = useState<string | null>(null);
  const t01Recipes = useMemo(() => FOUNDRY_RECIPES.filter(r => r.tier <= 1), []);
  const craftRecipes = useMemo(
    () => t01Recipes.filter(r => craftProf === 'All' || r.prof === craftProf || r.prof === 'All'),
    [t01Recipes, craftProf]
  );
  const effRecipe = craftRecipes.find(r => r.id === panelRecipeId) ?? craftRecipes[0] ?? null;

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

  // ── Upgrade helpers ─────────────────────────────────────────────────────────
  const entityUpgrades = upgradeLevels[activeEntityId] || {};
  function upgradeLevel(u: typeof SAMPLE_UPGRADES[number]) {
    return entityUpgrades[u.id] ?? u.baseLevel;
  }
  function doUpgrade(u: typeof SAMPLE_UPGRADES[number]) {
    setUpgradeLevels(prev => {
      const cur = { ...(prev[activeEntityId] || {}) };
      const lvl = cur[u.id] ?? u.baseLevel;
      if (lvl >= u.maxLevel) return prev;
      cur[u.id] = lvl + 1;
      return { ...prev, [activeEntityId]: cur };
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
  const masteryWeapon = equipment.mainhand?.name || 'Unarmed';

  return (
    <div className="mp-root">
      <div className="app">
        {/* TOP BAR */}
        <header className="top-bar">
          <div className="logo">
            <h1 style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Swords size={22} /> Grudge Warlords
            </h1>
            <span className="sub">Main Panel</span>
          </div>
          <div className="player-info">
            <Link href="/" className="text-muted hover:text-gold text-xs uppercase tracking-widest mr-4" style={{ textDecoration: 'none' }}>
              &larr; Return to Codex
            </Link>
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
            <span className="lvl">Lv.{entity.level} {entity.race} {entity.class}</span>
          </div>
        </header>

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
              <div className="stat-row"><span className="k">Equipped</span><span className="v">{equippedCount} / {EQUIP_SLOTS.length}</span></div>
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
              {activeTab === 'equipment' && (
                <>
                  <div className="section-title">Equipment Loadout — {entity.name}</div>
                  <div className="equip-layout">
                    <div className="equip-stack">
                      {LEFT_SLOT_IDS.map(id => <EquipCell key={id} slotId={id} />)}
                    </div>
                    <div className="equip-center-col">
                      <div className="eq-center">
                        <Emblem url={entityEmblemUrl} size={92} />
                      </div>
                    </div>
                    <div className="equip-stack">
                      {RIGHT_SLOT_IDS.map(id => <EquipCell key={id} slotId={id} />)}
                    </div>
                  </div>
                  <div className="section-title" style={{ marginTop: 20 }}>Equipped Set Bonuses</div>
                  <div style={{ padding: 12, background: 'linear-gradient(135deg,#1e1510,#160e08)', border: '1px solid var(--border-dim)', borderRadius: 10 }}>
                    {equippedCount > 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                        <strong style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>Loadout ({equippedCount}/{EQUIP_SLOTS.length}):</strong>
                        {' '}+{equippedCount * 3} armor, +{Math.floor(equippedCount * 1.5)}% block, +{equippedCount}% CC resistance from worn gear.
                      </div>
                    ) : (
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>No gear equipped — this entity fights with natural weapons.</div>
                    )}
                  </div>

                  <div className="section-title" style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Hexagon size={14} className="text-amber-300" /> Grudge Studio Identity
                  </div>
                  <div style={{ padding: 12, background: 'linear-gradient(135deg,#1e1510,#160e08)', border: '1px solid var(--border-dim)', borderRadius: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginBottom: studioLoadout.equippedCount > 0 ? 12 : 0 }}>
                      <div>
                        <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)' }}>Character ID</div>
                        <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--gold)', fontSize: 13 }}>{studioLoadout.characterId}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)' }}>Loadout Hash</div>
                        <div style={{ fontFamily: 'var(--font-mono)', color: studioLoadout.hash ? 'var(--green)' : 'var(--muted)', fontSize: 13 }}>{studioLoadout.hash ?? '—'}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--muted)' }}>Studio-Sourced</div>
                        <div style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted)', fontSize: 13 }}>{studioLoadout.studioCount}/{studioLoadout.equippedCount} items</div>
                      </div>
                    </div>
                    {studioLoadout.equippedCount > 0 && (
                      <div style={{ display: 'grid', gap: 3 }}>
                        {ALL_SLOT_IDS.map(id => {
                          const r = studioLoadout.items[id];
                          if (!r) return null;
                          return (
                            <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, padding: '4px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.025)' }}>
                              <span style={{ width: 74, flexShrink: 0, color: 'var(--muted)' }}>{slotMeta[id]?.label}</span>
                              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text)' }}>{r.name}</span>
                              {r.tierLabel && (
                                <span style={{ flexShrink: 0, color: r.accent || 'var(--muted)', fontSize: 10 }}>{r.tierLabel}</span>
                              )}
                              <span style={{ flexShrink: 0, fontFamily: 'var(--font-mono)', color: 'var(--muted)', fontSize: 10 }}>{r.uuid}</span>
                              {r.source === 'grudge-studio' && (
                                <span title="Resolved from the live Grudge Studio API" style={{ flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 3, color: 'var(--gold)', fontSize: 10 }}>
                                  <Hexagon size={10} /> Studio
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}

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
                    <span style={{ color: activeClass.color, fontFamily: 'var(--font-display)' }}>{activeClass.role}</span> · {entity.name} is a {activeClass.name} — unlocks gated by level (Lv.{entity.level})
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

              {activeTab === 'skillTree' && (
                <>
                  <div className="section-title">Weapon Mastery Tree</div>
                  <div className="tree-selector">
                    {WEAPON_SKILL_TREES.map(w => (
                      <button key={w.type} className={`tree-btn ${w.type === activeWeaponType ? 'active' : ''}`} onClick={() => setActiveWeaponType(w.type)}>
                        {w.label}
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 12 }}>
                    {WEAPON_NAME_TO_TYPE[String(entity.equippedWeapon || '').toUpperCase()] === activeWeaponType
                      ? <span style={{ color: 'var(--green)' }}>● Equipped by {entity.name}</span>
                      : <span>Ranks unlock with character level (Lv.{entity.level})</span>}
                  </div>
                  {weaponRanks.map(({ rank, nodes }) => {
                    const reqLevel = weaponRankLevel(rank);
                    const rankUnlocked = entity.level >= reqLevel;
                    return (
                      <div className="skill-tier" key={rank}>
                        <div className="tier-label">
                          Rank {rank} · Lv.{reqLevel}
                          {!rankUnlocked && (
                            <span style={{ color: 'var(--red)', marginLeft: 8, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Lock size={11} /> locked
                            </span>
                          )}
                        </div>
                        <div className="skill-grid">
                          {nodes.map((nd, si) => (
                            <div className={`skill-node ${rankUnlocked ? 'unlocked' : 'locked'}`} key={si}>
                              <div className="sk-icon" style={{ color: rankUnlocked ? 'var(--gold)' : 'var(--dim)' }}>
                                {rankUnlocked ? <SkillIcon name={nd.label} size={18} /> : <Lock size={16} />}
                              </div>
                              <div>
                                <div className="sk-name">{nd.label}</div>
                                <div className="sk-desc">{nd.description}</div>
                                <div className="sk-meta">
                                  {nd.cooldown != null && <span className="chip buff">CD {nd.cooldown}s</span>}
                                  {nd.effects.map(ef => <span key={ef} className="chip dmg">{ef.split('.').pop()}</span>)}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </>
              )}

              {activeTab === 'craft' && (
                <>
                  <div className="section-title">
                    Crafting Station
                    <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ fontSize: 10, color: 'var(--muted)', fontFamily: 'var(--font-mono)', textTransform: 'none', letterSpacing: 0 }}>Player tiers T0–T1</span>
                      <Link href="/foundry" className="text-gold hover:text-white text-xs font-sans tracking-normal" style={{ textDecoration: 'none' }}>Go to Foundry →</Link>
                    </span>
                  </div>
                  {/* Workbench (profession) selector */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
                    {['All', 'Miner', 'Forester', 'Mystic', 'Chef', 'Engineer'].map(p => {
                      const Emblem = p === 'All' ? null : professionEmblem(p);
                      return (
                        <button
                          key={p}
                          className={`tree-btn ${craftProf === p ? 'active' : ''}`}
                          onClick={() => { setCraftProf(p); setPanelRecipeId(null); }}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          {Emblem && <Emblem size={18} />}
                          {p === 'All' ? 'All Benches' : p}
                        </button>
                      );
                    })}
                  </div>
                  {/* Recipe chips for the selected bench */}
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                    {craftRecipes.map(rc => {
                      const RIcon = rc.icon;
                      return (
                        <button
                          key={rc.id}
                          className={`tree-btn ${rc.id === effRecipe?.id ? 'active' : ''}`}
                          onClick={() => setPanelRecipeId(rc.id)}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                        >
                          <RIcon size={14} /> {rc.n}
                          <span style={{ fontSize: 9, opacity: 0.7, fontFamily: 'var(--font-mono)' }}>T{rc.tier}</span>
                        </button>
                      );
                    })}
                    {craftRecipes.length === 0 && (
                      <span style={{ fontSize: 11, color: 'var(--muted)' }}>No recipes for this bench.</span>
                    )}
                  </div>
                  {effRecipe && (() => {
                    const r = effRecipe;
                    const can = foundry.checkCanCraft(r);
                    const isCrafting = foundry.state.isCrafting;
                    const mats = Object.entries(r.mats || {});
                    const RIcon = r.icon;
                    return (
                      <>
                        <div className="craft-layout">
                          <div>
                            <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>Materials</div>
                            <div className="craft-slots">
                              {mats.map(([name, qty]) => {
                                const have = foundry.state.inventory[name] || 0;
                                const enough = have >= (qty as number);
                                const MIcon = resourceIcon(name);
                                return (
                                  <div className="craft-slot" key={name} title={`${name}: have ${have}/${qty}`} style={{ borderColor: enough ? '#4a7a30' : '#7a3030' }}>
                                    <div style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', color: enough ? 'var(--gold)' : 'var(--red)' }}>
                                      <MIcon size={26} />
                                    </div>
                                    <span style={{ fontSize: 9, color: enough ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--font-mono)' }}>{have}/{qty as number}</span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                          <div className="craft-arrow"><ArrowRight size={20} /></div>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>Result</div>
                            <div className="craft-result" style={{ borderColor: (CRAFT_TIER_COLORS[r.tier] || 'var(--gold)') + '99' }}>
                              <div style={{ width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gold)' }}>
                                <RIcon size={34} />
                              </div>
                            </div>
                          </div>
                          <button
                            className="craft-btn"
                            onClick={() => foundry.craftItem(r.id)}
                            disabled={!can || isCrafting}
                            style={{ opacity: (can && !isCrafting) ? 1 : 0.5, cursor: (can && !isCrafting) ? 'pointer' : 'not-allowed' }}
                          >
                            {isCrafting ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Loader2 size={14} className="animate-spin" /> Crafting…</span>
                            ) : can ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Hammer size={14} /> Craft</span>
                            ) : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Ban size={14} /> Missing</span>
                            )}
                          </button>
                        </div>
                        <div className="section-title" style={{ marginTop: 20 }}>{r.n}</div>
                        <div style={{ fontSize: 12, color: 'var(--muted)', padding: 12, border: '1px solid var(--border-dim)', borderRadius: 8, lineHeight: 1.6 }}>
                          <span style={{ color: CRAFT_TIER_COLORS[r.tier] || 'var(--gold)', textTransform: 'uppercase', fontFamily: 'var(--font-display)', fontSize: 10 }}>{r.prof} · T{r.tier} · {r.type}</span>
                          {' — '}{r.desc}
                          {!can && !isCrafting && <div style={{ color: 'var(--red)', marginTop: 6, fontSize: 11 }}>Missing materials — gather more before crafting.</div>}
                        </div>
                      </>
                    );
                  })()}
                </>
              )}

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

              {activeTab === 'upgrade' && (
                <>
                  <div className="section-title">Equipment Upgrades</div>
                  <div className="upgrade-grid">
                    {SAMPLE_UPGRADES.map((u) => {
                      const lvl = upgradeLevel(u);
                      const maxed = lvl >= u.maxLevel;
                      return (
                        <div className="upgrade-card" key={u.id}>
                          <div className="u-name">{u.name}</div>
                          <div className="u-level">Lv. {lvl} / {u.maxLevel}</div>
                          <div className="q-progress" style={{ margin: '6px 0' }}><div className="q-fill" style={{ width: (lvl / u.maxLevel * 100) + '%' }}></div></div>
                          <div className="u-desc">{u.desc}</div>
                          <div className="u-desc" style={{ color: 'var(--cyan)', marginTop: 2 }}>Total: {u.perLevel.replace(/[\d.]+/, String((parseFloat(u.perLevel) * lvl).toFixed(0)))}</div>
                          <div className="u-cost">Next: {u.cost}</div>
                          <button className="craft-btn" style={{ marginTop: 8, padding: '4px 12px', fontSize: 11 }} onClick={() => doUpgrade(u)} disabled={maxed} >
                            {maxed ? 'Maxed' : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>Upgrade <ArrowRight size={12} /></span>}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}

              {activeTab === 'guild' && (
                <>
                  <div className="section-title">Guild</div>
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
                <span className="gold-display" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Coins size={14} /> {(entity.gold || 0).toLocaleString()}
                </span>
              </div>
              <div className="inv-grid">
                {Array(30).fill(0).map((_, i) => {
                  const item = (entity.inventory || INVENTORY_ITEMS)[i];
                  if (item) {
                    return (
                      <Slot
                        key={i}
                        variant="inventory"
                        size={48}
                        icon={item.path ? ICON(item.path) : undefined}
                        rarity={toRarity(item.rarity)}
                        cornerText={item.qty > 1 ? item.qty : undefined}
                        title={`${item.n} (${item.rarity})`}
                      >
                        {!item.path && <ItemIcon name={item.n} size={24} />}
                      </Slot>
                    );
                  }
                  return <Slot key={i} variant="inventory" size={48} />;
                })}
              </div>
              <div className="trash-zone">
                <div className="trash-slot"><Trash2 size={18} /></div>
                <span>Drop items here to destroy</span>
              </div>
            </div>

            <div style={{ display: rcolMode === 'skills' ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0, overflowY: 'auto', padding: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontSize: 9, color: 'var(--dim)', textTransform: 'uppercase', letterSpacing: 1.5, fontFamily: 'var(--font-display)' }}>
                  9 Skill Slots
                </div>
                {entityWeapons.length > 0 && (
                  <select
                    value={activeApiWeapon?.id || ''}
                    onChange={e => setSelectedWeaponId(e.target.value)}
                    style={{
                      background: 'var(--panel2)',
                      border: '1px solid var(--border-dim)',
                      color: 'var(--gold)',
                      fontSize: 10,
                      fontFamily: 'var(--font-display)',
                      padding: '2px 4px',
                      borderRadius: 4,
                      outline: 'none',
                      cursor: 'pointer'
                    }}
                  >
                    {entityWeapons.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {isWeaponSkillsError && (
                <div style={{ fontSize: 10, color: 'var(--red)', padding: 8, border: '1px solid var(--red)', borderRadius: 4, background: 'rgba(212,80,80,0.1)', marginBottom: 8 }}>
                  Failed to load API skills.
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                {(() => {
                  let gridSlots: any[] = [];
                  if (isWeaponSkillsLoading) {
                    for (let i = 0; i < 9; i++) {
                      gridSlots.push(
                        <div key={`skel-${i}`} style={{
                          aspectRatio: 1, background: 'linear-gradient(135deg,#1a0f08,#0f0805)',
                          border: '2px solid #2a1a0a', borderRadius: 8, opacity: 0.5
                        }} />
                      );
                    }
                    return gridSlots;
                  }

                  if (entityWeapons.length > 0 && activeApiWeapon) {
                    const liveGrid = weaponSkillGrid(activeApiWeapon, 9);
                    return liveGrid.map((sk, i) => {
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
                          <img src={grudgeAssetUrl(sk.icon)} alt="" style={{ width: 28, height: 28, objectFit: 'contain' }} />
                          <span style={{ fontSize: 7, color: '#888', textAlign: 'center', fontFamily: 'var(--font-display)', textTransform: 'uppercase', letterSpacing: .3, padding: '0 3px', lineHeight: 1.2, marginTop: 2 }}>{sk.name}</span>
                        </div>
                      );
                    });
                  }

                  const fallbackSkills = entity.skills || [];
                  for (let i = 0; i < 9; i++) {
                    const sk = fallbackSkills[i] || {};
                    const filled = !!sk.name;
                    const act = sk.active;
                    gridSlots.push(
                      <div key={`fb-${i}`} title={sk.name ? `${sk.name}\n${sk.desc}` : 'Empty'} style={{
                        aspectRatio: 1, background: act ? 'linear-gradient(135deg,#1a2808,#122008)' : 'linear-gradient(135deg,#1a0f08,#0f0805)',
                        border: `2px solid ${act ? '#3a5820' : '#2a1a0a'}`, borderRadius: 8,
                        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                        cursor: 'pointer', transition: '.15s', position: 'relative', overflow: 'hidden',
                        boxShadow: act ? '0 0 8px rgba(58,88,32,.4)' : 'none'
                      }}>
                        <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 8, color: '#555', fontFamily: 'var(--font-mono)' }}>{i + 1}</span>
                        {filled && (
                          <>
                            <SkillIcon name={sk.name} size={22} />
                            <span style={{ fontSize: 7, color: '#888', textAlign: 'center', fontFamily: 'var(--font-display)', textTransform: 'uppercase', letterSpacing: .3, padding: '0 3px', lineHeight: 1.2, marginTop: 2 }}>{sk.name}</span>
                          </>
                        )}
                      </div>
                    );
                  }
                  return gridSlots;
                })()}
              </div>
            </div>
          </aside>
        </div>

        {/* BOTTOM: HOTBAR */}
        <footer className="bottom-bar">
          <div className="hotbar">
            {HOTBAR.map((h, i) => (
              <div className="hb-slot" title={h.label} key={i}>
                <span className="key">{h.key}</span>
                {h.label && (
                  <div style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <SkillIcon name={h.label} size={24} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </footer>
      </div>

      {hoveredSkill && (
        <div className="tooltip show" style={{ left: tooltipPos.x, top: tooltipPos.y }}>
          <div className="tt-name">{hoveredSkill.name}</div>
          <div className="tt-type">Tier {hoveredSkill.tier} • {hoveredSkill.slotLabel}</div>
          {hoveredSkill.damage !== null && <div style={{ fontSize: 10, color: '#ff8b95', marginTop: 4 }}>Damage: {hoveredSkill.damage}</div>}
          {hoveredSkill.cooldown !== null && <div style={{ fontSize: 10, color: '#84b2ff', marginTop: 2 }}>Cooldown: {hoveredSkill.cooldown}s</div>}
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
