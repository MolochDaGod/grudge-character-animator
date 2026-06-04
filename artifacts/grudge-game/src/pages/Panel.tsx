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
  CLASS_TREES,
  WEAPON_TREES,
  SAMPLE_QUESTS,
  SAMPLE_UPGRADES,
  GUILD_MEMBERS,
  RARITY_COLOR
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

export default function Panel() {
  const [activeEntityId, setActiveEntityId] = useState<string>('player');
  const [rcolMode, setRcolMode] = useState<'inv' | 'skills'>('inv');
  const [activeTab, setActiveTab] = useState<string>('equipment');
  const [activeClassTab, setActiveClassTab] = useState<string>('Warrior');
  const [activeWeaponTab, setActiveWeaponTab] = useState<string>('Sword');
  
  // Custom attr points for the selected entity (default to their base)
  const [attrPointsOverrides, setAttrPointsOverrides] = useState<Record<string, Record<string, number>>>({});

  const entity = MP_ENTITIES[activeEntityId];
  const attributePoints = attrPointsOverrides[activeEntityId] || entity.attrPoints;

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

  // Live weapon skills API
  const { data: weaponSkillsDoc, isLoading: isWeaponSkillsLoading, isError: isWeaponSkillsError } = useGrudgeWeaponSkills();

  const entityWeapons = useMemo(() => {
    if (!weaponSkillsDoc || !entity) return [];
    return weaponTypesForClass(weaponSkillsDoc, entity.class as GrudgeClassId);
  }, [weaponSkillsDoc, entity]);

  const [selectedWeaponId, setSelectedWeaponId] = useState<string>('');

  // Default the live skills grid to the active entity's EQUIPPED weapon; reset on entity change.
  useEffect(() => {
    const equipped = entity?.equippedWeapon as string | undefined;
    const next = equipped && entityWeapons.some(w => w.id === equipped)
      ? equipped
      : (entityWeapons[0]?.id ?? '');
    setSelectedWeaponId(next);
  }, [activeEntityId, entityWeapons]);

  const activeWeaponType = useMemo(() => {
    if (!weaponSkillsDoc || entityWeapons.length === 0) return undefined;
    const found = entityWeapons.find(w => w.id === selectedWeaponId);
    if (found) return found;
    return entityWeapons[0];
  }, [weaponSkillsDoc, entityWeapons, selectedWeaponId]);

  const [hoveredSkill, setHoveredSkill] = useState<FlatWeaponSkill | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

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
            return (
              <div key={id} className={`entity-chip ${id === activeEntityId ? 'active' : ''}`} onClick={() => setActiveEntityId(id)}>
                <span className="ec-emoji">{e.emoji}</span>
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
              <div className="char-silhouette">Character<br />Preview</div>
            </div>
            <div className="stat-section">
              <h3>Attributes</h3>
              {ATTR_META.map(a => {
                const v = attributePoints[a.id] || 0;
                return (
                  <div className="stat-row" key={a.id}>
                    <span className="k" style={{ color: a.color }}>{a.emoji} {a.id}</span>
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
              <div className="stat-row"><span className="k">EXP</span><span className="v">42,580 / 60,000</span></div>
              <div className="stat-row"><span className="k">Attr Pts</span><span className={`v ${availablePoints > 0 ? 'green' : ''}`}>{availablePoints}</span></div>
              <div className="stat-row"><span className="k">Skill Pts</span><span className="v green">3</span></div>
              <div className="stat-row"><span className="k">Mastery</span><span className="v">Sword 14</span></div>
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
              {TABS.map(t => (
                <button
                  key={t.id}
                  className={`tab-btn ${t.id === activeTab ? 'active' : ''}`}
                  onClick={() => setActiveTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </nav>
            <div className="content-area">
              {activeTab === 'equipment' && (
                <>
                  <div className="section-title">Equipment Loadout</div>
                  <div className="equip-layout">
                    <div className="equip-stack">
                      {EQUIP_SLOTS.slice(0, 4).map(s => (
                        <div className="eq-slot" title={s.equipped} key={s.id}>
                          <div style={{ width: 54, height: 54, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {iconHTML(s.path, s.emoji, 54)}
                          </div>
                          <span className="cat">{s.label}</span>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                      <div className="eq-center" title={EQUIP_SLOTS[9].equipped}>
                        <div style={{ width: 110, height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {iconHTML(EQUIP_SLOTS[9].path, EQUIP_SLOTS[9].emoji, 110)}
                        </div>
                      </div>
                      <div className="eq-slot" style={{ width: 80, height: 80 }} title={EQUIP_SLOTS[10].equipped}>
                        <div style={{ width: 60, height: 60, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {iconHTML(EQUIP_SLOTS[10].path, EQUIP_SLOTS[10].emoji, 60)}
                        </div>
                        <span className="cat">Off-Hand</span>
                      </div>
                    </div>
                    <div className="equip-stack">
                      {EQUIP_SLOTS.slice(4, 9).map(s => (
                        <div className="eq-slot" title={s.equipped} key={s.id}>
                          <div style={{ width: 54, height: 54, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {iconHTML(s.path, s.emoji, 54)}
                          </div>
                          <span className="cat">{s.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="section-title" style={{ marginTop: 20 }}>Equipped Set Bonuses</div>
                  <div style={{ padding: 12, background: 'linear-gradient(135deg,#1e1510,#160e08)', border: '1px solid var(--border-dim)', borderRadius: 10 }}>
                    <div style={{ fontSize: 12, color: 'var(--muted)' }}>
                      <strong style={{ color: 'var(--gold)', fontFamily: 'var(--font-display)' }}>Warden Captain (3/5):</strong> +18 defense, +12% block, +8% CC resistance.
                    </div>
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
                          <div className="attr-icon" style={{ borderColor: a.color + '66', color: a.color }}>{a.emoji}</div>
                          <div className="attr-info" style={{ flex: 1, minWidth: 0 }}>
                            <div className="name" style={{ color: a.color }}>{a.id}</div>
                            <div className="val">{v as number}</div>
                            <div className="desc">{a.desc}</div>
                          </div>
                          <button className="attr-btn" onClick={() => handleAddPoint(a.id)} title="Add point">+</button>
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

              {activeTab === 'classSkill' && (() => {
                const classes = Object.keys(CLASS_TREES);
                const tree = CLASS_TREES[activeClassTab];
                return (
                  <>
                    <div className="section-title">Class Skill Tree</div>
                    <div className="tree-selector">
                      {classes.map(c => (
                        <button key={c} className={`tree-btn ${c === activeClassTab ? 'active' : ''}`} onClick={() => setActiveClassTab(c)}>
                          <span className={`class-badge ${c.toLowerCase()}`}>{c}</span>
                        </button>
                      ))}
                    </div>
                    {tree.tiers.map((tier: any, ti: number) => (
                      <div className="skill-tier" key={ti}>
                        <div className="tier-label">{tier.name}</div>
                        <div className="skill-grid">
                          {tier.skills.map((sk: any, si: number) => (
                            <div className={`skill-node ${Math.random() > 0.5 ? 'unlocked' : ''}`} key={si}>
                              <div className="sk-icon">{sk.icon}</div>
                              <div>
                                <div className="sk-name">{sk.name}</div>
                                <div className="sk-desc">{sk.desc}</div>
                                <div className="sk-meta">
                                  {sk.chips.map((c: string) => <span key={c} className={`chip ${c}`}>{c}</span>)}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </>
                );
              })()}

              {activeTab === 'skillTree' && (() => {
                const weapons = Object.keys(WEAPON_TREES);
                const tree = WEAPON_TREES[activeWeaponTab];
                return (
                  <>
                    <div className="section-title">Weapon Mastery Tree</div>
                    <div className="tree-selector">
                      {weapons.map(w => (
                        <button key={w} className={`tree-btn ${w === activeWeaponTab ? 'active' : ''}`} onClick={() => setActiveWeaponTab(w)}>
                          {WEAPON_TREES[w].icon} {w}
                        </button>
                      ))}
                    </div>
                    {tree.tiers.map((tier: any, ti: number) => (
                      <div className="skill-tier" key={ti}>
                        <div className="tier-label">{tier.name}</div>
                        <div className="skill-grid">
                          {tier.skills.map((sk: any, si: number) => (
                            <div className={`skill-node ${Math.random() > 0.5 ? 'unlocked' : ''}`} key={si}>
                              <div className="sk-icon">{sk.icon}</div>
                              <div>
                                <div className="sk-name">{sk.name}</div>
                                <div className="sk-desc">{sk.desc}</div>
                                <div className="sk-meta">
                                  {sk.chips.map((c: string) => <span key={c} className={`chip ${c}`}>{c}</span>)}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </>
                );
              })()}

              {activeTab === 'craft' && (
                <>
                  <div className="section-title">
                    Crafting Station
                    <Link href="/foundry" className="text-gold hover:text-white ml-auto text-xs font-sans tracking-normal" style={{ textDecoration: 'none', marginLeft: 'auto' }}>Go to Foundry →</Link>
                  </div>
                  <div className="craft-layout">
                    <div>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>Ingredients</div>
                      <div className="craft-slots">
                        {Array(6).fill(0).map((_, i) => <div className="craft-slot" key={i}>Slot {i + 1}</div>)}
                      </div>
                    </div>
                    <div className="craft-arrow">→</div>
                    <div style={{ textAlign: 'center' }}>
                      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 8 }}>Result</div>
                      <div className="craft-result">?</div>
                    </div>
                    <button className="craft-btn">Craft</button>
                  </div>
                  <div className="section-title" style={{ marginTop: 20 }}>Known Recipes</div>
                  <div style={{ fontSize: 11, color: 'var(--muted)', padding: 12, border: '1px dashed var(--border-dim)', borderRadius: 8, textAlign: 'center' }}>
                    Discover recipes by combining ingredients...
                  </div>
                </>
              )}

              {activeTab === 'quest' && (
                <>
                  <div className="section-title">Active Quests</div>
                  {SAMPLE_QUESTS.map((q, i) => (
                    <div className="quest-card" key={i}>
                      <div className="q-title">{q.title}</div>
                      <div className="q-desc">{q.desc}</div>
                      <div className="q-progress"><div className="q-fill" style={{ width: q.progress + '%' }}></div></div>
                      <div className="q-reward">Reward: {q.reward}</div>
                    </div>
                  ))}
                </>
              )}

              {activeTab === 'upgrade' && (
                <>
                  <div className="section-title">Equipment Upgrades</div>
                  <div className="upgrade-grid">
                    {SAMPLE_UPGRADES.map((u, i) => (
                      <div className="upgrade-card" key={i}>
                        <div className="u-name">{u.name}</div>
                        <div className="u-level">{u.level}</div>
                        <div className="u-desc">{u.desc}</div>
                        <div className="u-cost">Cost: {u.cost}</div>
                      </div>
                    ))}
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
                      <div className="gcap">Members: {GUILD_MEMBERS.length} / 50</div>
                    </div>
                  </div>
                  <div className="section-title">Members</div>
                  <div className="member-list">
                    {GUILD_MEMBERS.map((m, i) => (
                      <div className="member-row" key={i}>
                        <div className={`member-dot ${m.online ? 'online' : 'offline'}`}></div>
                        <span className="member-name">{m.name}</span>
                        <span className="member-lvl">Lv.{m.level}</span>
                        <span className="member-rank">{m.rank}</span>
                      </div>
                    ))}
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
                    value={activeWeaponType?.id || ''}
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
                  // Wait, use live skills if available. If no API weapons for this class, fallback to hardcoded
                  let gridSlots: any[] = [];
                  if (isWeaponSkillsLoading) {
                    // Loading skeleton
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

                  if (entityWeapons.length > 0 && activeWeaponType) {
                    // Live API data
                    const liveGrid = weaponSkillGrid(activeWeaponType, 9);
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

                  // Fallback to mockup data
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
