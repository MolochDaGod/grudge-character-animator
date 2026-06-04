import React, { useState, useMemo, useEffect } from 'react';
import { Link } from 'wouter';
import '../styles/mainpanel.css';
import {
  MP_ENTITIES,
  MP_ENTITY_ORDER,
  TOTAL_POINTS,
  BASE_STATS,
  ATTR_META,
  ATTR_DEFS,
  STAT_LABELS,
  TABS,
  EQUIP_SLOTS,
  INVENTORY_ITEMS,
  HOTBAR,
  SAMPLE_QUESTS,
  SAMPLE_UPGRADES,
  GUILD_MEMBERS,
  RANK_ORDER,
  RECIPES,
  RARITY_COLOR,
  getEquipment,
  type EquipItem,
  type CraftRecipe
} from './PanelData';
import {
  useGrudgeWeaponSkills,
  weaponTypesForClass,
  weaponSkillGrid,
  grudgeAssetUrl,
  GrudgeClassId,
  GrudgeWeaponType,
  FlatWeaponSkill
} from '@/lib/grudge-api';
import {
  CLASSES,
  WEAPON_SKILL_TREES,
  type ClassId,
  type WeaponType
} from '@workspace/game-content';
import { entityEmblem } from '@/lib/emblems';
import { usePersisted, pickDeterministic } from '@/lib/usePersisted';

const CDN = 'https://molochdagod.github.io/ObjectStore';
const ICON = (p: string | null | undefined) => p ? CDN + '/' + String(p).replace(/^\//, '') : '';

function IconImg({ path, emoji, size = 40 }: { path: string | null | undefined; emoji: string; size?: number }) {
  const glyph = emoji || '⬡';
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
  return <span style={{ fontSize: `${Math.round(size * 0.55)}px` }}>{glyph}</span>;
}

function iconHTML(path: string | null | undefined, emoji: string, size: number = 40) {
  return <IconImg path={path} emoji={emoji} size={size} />;
}

/** Attribute icon (supplied 64px art) with emoji fallback. */
function AttrIcon({ icon, emoji, size = 28 }: { icon: string; emoji: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (icon && !failed) {
    return <img src={icon} alt="" style={{ width: size, height: size, objectFit: 'contain' }} onError={() => setFailed(true)} />;
  }
  return <span style={{ fontSize: Math.round(size * 0.7) }}>{emoji}</span>;
}

/** Ornate race/class/faction emblem with emoji fallback (for entity chips & preview). */
function Emblem({ url, emoji, size }: { url: string | null; emoji: string; size: number }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [url]);
  if (url && !failed) {
    return <img src={url} alt="" style={{ width: size, height: size, objectFit: 'contain' }} onError={() => setFailed(true)} />;
  }
  return <span style={{ fontSize: Math.round(size * 0.8), lineHeight: 1 }}>{emoji}</span>;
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
  const [activeEntityId, setActiveEntityId] = useState<string>('player');
  const [rcolMode, setRcolMode] = useState<'inv' | 'skills'>('inv');
  const [activeTab, setActiveTab] = useState<string>('equipment');
  const [activeClassId, setActiveClassId] = useState<ClassId>('warrior');
  const [activeWeaponType, setActiveWeaponType] = useState<WeaponType>('sword');

  // Custom attr points for the selected entity (default to their base)
  const [attrPointsOverrides, setAttrPointsOverrides] = useState<Record<string, Record<string, number>>>({});

  // Persisted, per-entity interactive state for the working tabs.
  const [craftCounts, setCraftCounts] = usePersisted<Record<string, Record<string, number>>>('craftCounts', {});
  const [questState, setQuestState] = usePersisted<Record<string, { tracked: string[]; claimed: string[] }>>('quests', {});
  const [upgradeLevels, setUpgradeLevels] = usePersisted<Record<string, Record<string, number>>>('upgrades', {});

  const entity = MP_ENTITIES[activeEntityId];
  const attributePoints = attrPointsOverrides[activeEntityId] || entity.attrPoints;
  const equipment = getEquipment(activeEntityId);

  // Sync the class/weapon skill selectors to the active entity on switch.
  useEffect(() => {
    setActiveClassId(classIdFor(entity.class));
    const wt = WEAPON_NAME_TO_TYPE[String(entity.equippedWeapon || '').toUpperCase()];
    if (wt && WEAPON_SKILL_TREES.some(t => t.type === wt)) setActiveWeaponType(wt);
    else setActiveWeaponType(WEAPON_SKILL_TREES[0].type);
  }, [activeEntityId]);

  const totalPointsSpent = Object.values(attributePoints).reduce((a, b) => (a as number) + (b as number), 0) as number;
  const availablePoints = TOTAL_POINTS - totalPointsSpent;

  function calculateStats() {
    const s = { ...BASE_STATS } as Record<string, number>;
    for (const [attr, pts] of Object.entries(attributePoints)) {
      const def = ATTR_DEFS[attr as keyof typeof ATTR_DEFS];
      if (!def || (pts as number) <= 0) continue;
      for (const [key, per] of Object.entries(def.gains)) {
        if (s[key] !== undefined) s[key] += per * (pts as number);
      }
    }
    const tac = (attributePoints.Tactics as number) || 0;
    if (tac > 0) {
      const mult = 1 + (tac * 0.5 / 100);
      for (const key of Object.keys(s)) {
        if (key !== 'health' && key !== 'mana' && key !== 'stamina') s[key] *= mult;
      }
    }
    return s;
  }

  const s = calculateStats();

  function calculateCombatPower(s: Record<string, number>) {
    const ehp = s.health * (1 + s.defense / 100) * (1 + s.resistance / 100);
    const dps = (s.damage + 10) * (1 + (s.criticalChance / 100) * (s.criticalDamage / 100)) * (1 + s.attackSpeed / 100);
    const util = s.cooldownReduction * 2 + s.manaRegen * 10 + s.movementSpeed * 2;
    return Math.floor(ehp * 0.4 + dps * 2.5 + util * 5);
  }

  const cp = calculateCombatPower(s);

  function buildRating(cp: number) {
    if (cp > 5400) return { letter: 'S+', color: '#fbbf24' };
    if (cp > 4800) return { letter: 'S', color: '#fbbf24' };
    if (cp > 4200) return { letter: 'A', color: '#a855f7' };
    if (cp > 3600) return { letter: 'B', color: '#6ec96e' };
    if (cp > 3000) return { letter: 'C', color: '#f5e2c1' };
    if (cp > 2400) return { letter: 'D', color: '#d89040' };
    return { letter: 'F', color: '#d45050' };
  }

  function buildTier(cp: number) {
    if (cp > 5400) return { name: 'Legendary', color: '#89f7fe' };
    if (cp > 4800) return { name: 'Warlord', color: '#f97316' };
    if (cp > 4200) return { name: 'Epic', color: '#a855f7' };
    if (cp > 3000) return { name: 'Hero', color: '#3b82f6' };
    return { name: 'Normal', color: '#9ca3af' };
  }

  const r = buildRating(cp);
  const t = buildTier(cp);

  const PCT_STATS = new Set(['attackSpeed', 'accuracy', 'criticalChance', 'criticalDamage', 'block', 'blockEffect', 'evasion', 'resistance', 'drainHealth', 'damageReduction', 'movementSpeed', 'cooldownReduction', 'armorPenetration', 'blockPenetration', 'ccResistance', 'spellblock', 'defenseBreak', 'spellAccuracy', 'cdrResist', 'defenseBreakResist', 'bleedResist', 'statusEffect', 'dodge', 'reflexTime', 'criticalEvasion', 'fallDamage', 'comboCooldownRed', 'stagger', 'abilityCost']);

  function fmtStat(key: string, v: number) {
    if (PCT_STATS.has(key)) return v.toFixed(2) + '%';
    return Math.floor(v).toLocaleString();
  }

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
    if (!weaponSkillsDoc || !entity) return [];
    return weaponTypesForClass(weaponSkillsDoc, entity.class as GrudgeClassId);
  }, [weaponSkillsDoc, entity]);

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

  // ── Equipment derivations ───────────────────────────────────────────────────
  const LEFT_SLOT_IDS = ['helmet', 'chest', 'legs', 'boots', 'gloves'];
  const RIGHT_SLOT_IDS = ['belt', 'cape', 'ring', 'amulet'];
  const slotMeta = useMemo(() => Object.fromEntries(EQUIP_SLOTS.map(sl => [sl.id, sl])), []);
  const equippedCount = useMemo(() => Object.values(equipment).filter(Boolean).length, [equipment]);

  function EquipCell({ slotId, size = 54, big = false }: { slotId: string; size?: number; big?: boolean }) {
    const meta = slotMeta[slotId];
    const eq = equipment[slotId];
    const rcol = eq ? (RARITY_COLOR[eq.rarity] || 'var(--border)') : 'var(--border-dim)';
    return (
      <div
        className={big ? 'eq-slot eq-weapon' : 'eq-slot'}
        title={eq ? `${eq.name} (${eq.rarity})` : `${meta?.label} — empty`}
        style={{
          width: big ? 84 : 72,
          height: big ? 84 : 72,
          borderColor: eq ? rcol + '99' : 'var(--border-dim)',
          boxShadow: eq ? `inset 0 0 10px ${rcol}22` : 'none',
          opacity: eq ? 1 : 0.55
        }}
      >
        <div style={{ width: size, height: size, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {eq ? iconHTML(eq.path, eq.emoji, size) : <span style={{ fontSize: Math.round(size * 0.4), color: 'var(--dim)' }}>{meta?.emoji}</span>}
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

  // ── Crafting helpers ────────────────────────────────────────────────────────
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(RECIPES[0].id);
  const [craftFlash, setCraftFlash] = useState(false);
  const selectedRecipe: CraftRecipe = useMemo(
    () => RECIPES.find(r => r.id === selectedRecipeId) ?? RECIPES[0],
    [selectedRecipeId]
  );
  const ownedMaterials = useMemo(() => {
    const inv: { n: string; qty: number }[] = entity.inventory || INVENTORY_ITEMS;
    const map: Record<string, number> = {};
    for (const it of inv) map[it.n] = (map[it.n] || 0) + (it.qty || 1);
    return map;
  }, [entity]);
  const canCraft = selectedRecipe.ingredients.every(ing => (ownedMaterials[ing.n] || 0) >= ing.qty);
  const entityCrafted = craftCounts[activeEntityId] || {};

  function handleCraft() {
    if (!canCraft) return;
    setCraftCounts(prev => {
      const ent = { ...(prev[activeEntityId] || {}) };
      ent[selectedRecipe.id] = (ent[selectedRecipe.id] || 0) + 1;
      return { ...prev, [activeEntityId]: ent };
    });
    setCraftFlash(true);
    window.setTimeout(() => setCraftFlash(false), 1200);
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
            <h1>⚔ Grudge Warlords</h1>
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

        {/* ENTITY SELECTOR BAR */}
        <div className="entity-selector-bar">
          <span className="es-label">Viewing:</span>
          {MP_ENTITY_ORDER.map(id => {
            const e = MP_ENTITIES[id];
            const emb = entityEmblem({ cls: e.class, race: e.race, faction: e.faction });
            return (
              <div key={id} className={`entity-chip ${id === activeEntityId ? 'active' : ''}`} onClick={() => setActiveEntityId(id)}>
                <span className="ec-emoji" style={{ width: 18, height: 18, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Emblem url={emb} emoji={e.emoji} size={18} />
                </span>
                <span className="ec-name">{e.name}</span>
                <span className="ec-lvl">Lv.{e.level}</span>
                <span className={`ec-type ${e.type}`}>{e.type}</span>
              </div>
            );
          })}
        </div>

        <div className="main-body">
          {/* LEFT: STATS */}
          <aside className="left-col">
            <div className="char-preview">
              <div className="char-silhouette" style={{ flexDirection: 'column', gap: 6 }}>
                <Emblem url={entityEmblemUrl} emoji={entity.emoji} size={88} />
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
                      <AttrIcon icon={a.icon} emoji={a.emoji} size={16} /> {a.id}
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
                      <EquipCell slotId="mainhand" big size={56} />
                      <div className="eq-center">
                        <Emblem url={entityEmblemUrl} emoji={entity.emoji} size={92} />
                      </div>
                      <EquipCell slotId="offhand" big size={56} />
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
                            <AttrIcon icon={a.icon} emoji={a.emoji} size={30} />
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
                  <div className="section-title">Class Skill Tree</div>
                  <div className="tree-selector">
                    {CLASSES.map(c => (
                      <button key={c.id} className={`tree-btn ${c.id === activeClassId ? 'active' : ''}`} onClick={() => setActiveClassId(c.id)}>
                        <span className={`class-badge ${c.id}`}>{c.name}</span>
                      </button>
                    ))}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 12 }}>
                    <span style={{ color: activeClass.color, fontFamily: 'var(--font-display)' }}>{activeClass.role}</span> · unlocks gated by {entity.name}'s level (Lv.{entity.level})
                  </div>
                  {activeClass.tiers.map((tier, ti) => (
                    <div className="skill-tier" key={ti}>
                      <div className="tier-label">
                        {tier.label} · Lv.{tier.level} {tier.auto ? '(auto)' : `(pick ${tier.picks})`}
                        {entity.level < tier.level && <span style={{ color: 'var(--red)', marginLeft: 8 }}>🔒 locked</span>}
                      </div>
                      <div className="skill-grid">
                        {tier.skills.map((sk, si) => {
                          const unlocked = classSkillUnlocked(tier, sk.id);
                          return (
                            <div className={`skill-node ${unlocked ? 'unlocked' : 'locked'}`} key={si}>
                              <div className="sk-icon" style={{ color: unlocked ? activeClass.color : 'var(--dim)' }}>{unlocked ? '✦' : '🔒'}</div>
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
                          {!rankUnlocked && <span style={{ color: 'var(--red)', marginLeft: 8 }}>🔒 locked</span>}
                        </div>
                        <div className="skill-grid">
                          {nodes.map((nd, si) => (
                            <div className={`skill-node ${rankUnlocked ? 'unlocked' : 'locked'}`} key={si}>
                              <div className="sk-icon" style={{ color: rankUnlocked ? 'var(--gold)' : 'var(--dim)' }}>{rankUnlocked ? '✦' : '🔒'}</div>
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
                    <Link href="/foundry" className="text-gold hover:text-white ml-auto text-xs font-sans tracking-normal" style={{ textDecoration: 'none', marginLeft: 'auto' }}>Go to Foundry →</Link>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                    {RECIPES.map(rc => (
                      <button key={rc.id} className={`tree-btn ${rc.id === selectedRecipeId ? 'active' : ''}`} onClick={() => setSelectedRecipeId(rc.id)}>
                        {rc.name}{entityCrafted[rc.id] ? ` ·${entityCrafted[rc.id]}` : ''}
                      </button>
                    ))}
                  </div>
                  <div className="craft-layout">
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>Ingredients</div>
                      <div className="craft-slots">
                        {selectedRecipe.ingredients.map((ing, i) => {
                          const owned = ownedMaterials[ing.n] || 0;
                          const enough = owned >= ing.qty;
                          return (
                            <div className="craft-slot" key={i} title={`${ing.n}: have ${owned}/${ing.qty}`} style={{ borderColor: enough ? '#4a7a30' : '#7a3030' }}>
                              <div style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {iconHTML(ing.path, ing.emoji, 40)}
                              </div>
                              <span style={{ fontSize: 9, color: enough ? 'var(--green)' : 'var(--red)', fontFamily: 'var(--font-mono)' }}>{owned}/{ing.qty}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    <div className="craft-arrow">→</div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>Result</div>
                      <div className="craft-result" style={{ borderColor: (RARITY_COLOR[selectedRecipe.rarity] || 'var(--gold)') + '99' }}>
                        <div style={{ width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {iconHTML(selectedRecipe.path, selectedRecipe.emoji, 48)}
                        </div>
                      </div>
                    </div>
                    <button className="craft-btn" onClick={handleCraft} disabled={!canCraft} style={{ opacity: canCraft ? 1 : 0.5, cursor: canCraft ? 'pointer' : 'not-allowed' }}>
                      {craftFlash ? '✓ Crafted!' : 'Craft'}
                    </button>
                  </div>
                  <div className="section-title" style={{ marginTop: 20 }}>{selectedRecipe.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--muted)', padding: 12, border: '1px solid var(--border-dim)', borderRadius: 8, lineHeight: 1.6 }}>
                    <span style={{ color: RARITY_COLOR[selectedRecipe.rarity] || 'var(--gold)', textTransform: 'uppercase', fontFamily: 'var(--font-display)', fontSize: 10 }}>{selectedRecipe.rarity}</span>
                    {' — '}{selectedRecipe.result}
                    {!canCraft && <div style={{ color: 'var(--red)', marginTop: 6, fontSize: 11 }}>Missing materials — gather more before crafting.</div>}
                    {entityCrafted[selectedRecipe.id] ? <div style={{ color: 'var(--green)', marginTop: 6, fontSize: 11 }}>Crafted {entityCrafted[selectedRecipe.id]}× by {entity.name}.</div> : null}
                  </div>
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
                              {isTracked ? '★ Tracked' : '☆ Track'}
                            </button>
                          </div>
                          <div className="q-desc">{q.desc}</div>
                          <div className="q-progress"><div className="q-fill" style={{ width: q.progress + '%' }}></div></div>
                          <div className="q-reward" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span>Reward: {q.reward}</span>
                            {complete && (
                              isClaimed
                                ? <span style={{ marginLeft: 'auto', color: 'var(--green)', fontSize: 11 }}>✓ Claimed</span>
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
                            {maxed ? 'Maxed' : 'Upgrade →'}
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
                    <div className="guild-crest">⚔</div>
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
            <div className="rcol-mode-bar">
              <button className={`rcol-mode-btn ${rcolMode === 'inv' ? 'active' : ''}`} onClick={() => setRcolMode('inv')}>🎒 Inventory</button>
              <button className={`rcol-mode-btn ${rcolMode === 'skills' ? 'active' : ''}`} onClick={() => setRcolMode('skills')}>⚡ Skills</button>
            </div>

            <div style={{ display: rcolMode === 'inv' ? 'flex' : 'none', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              <div className="inv-header">
                <h3>{entity.name} — Inventory</h3>
                <span className="gold-display">⚜ {(entity.gold || 0).toLocaleString()}</span>
              </div>
              <div className="inv-grid">
                {Array(30).fill(0).map((_, i) => {
                  const item = (entity.inventory || INVENTORY_ITEMS)[i];
                  if (item) {
                    const rcol = RARITY_COLOR[item.rarity] || 'var(--border-dim)';
                    return (
                      <div className="inv-cell filled" title={`${item.n} (${item.rarity})`} key={i} style={{ borderColor: rcol + '66', boxShadow: `inset 0 0 8px ${rcol}22` }}>
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {iconHTML(item.path, item.e, 36)}
                        </div>
                        {item.qty > 1 && <span className="qty">{item.qty}</span>}
                      </div>
                    );
                  }
                  return <div className="inv-cell" key={i}></div>;
                })}
              </div>
              <div className="trash-zone">
                <div className="trash-slot">🗑</div>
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
                            <span style={{ fontSize: 22, lineHeight: 1 }}>{sk.icon}</span>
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
                {h.path && (
                  <div style={{ width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {iconHTML(h.path, h.emoji, 32)}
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
