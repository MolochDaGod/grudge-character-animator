import { useMemo, useState, useEffect } from 'react';
import { Loader2, Ban, Star, Swords, Sparkles } from 'lucide-react';
import {
  useGrudgeMasterWeapons,
  masterWeaponLinesByCategory,
  parseWeaponSkills,
  grudgeAssetUrl,
  type MasterWeaponLine,
  type GrudgeMasterWeapon,
  type ParsedWeaponSkill,
} from '@/lib/grudge-api';

/**
 * Live "Weapon Skills" browser, driven by the master-weapons.json feed (the same
 * source the /game/spellbook Weapons tab uses). This is the center-tab content
 * that sits beside the point-allocation "Weapons Mastery" talent tree.
 *
 * Unlike the spellbook list (Tier-1 bases only), this renders a per-weapon TIERED
 * TREE: category → named-weapon line → the line's 8 tier rungs (T1 Common →
 * T8 Legendary, colored by the feed's tierColor with its scaling stats) plus the
 * line's authored skill loadout (signature → abilities → passives). The skills are
 * identical across a line's tiers — only stats scale — so the skill cards render
 * once with the line's REAL icon.
 *
 * Styled with the Main Panel CSS vars (mainpanel.css) — NEVER emoji, lucide +
 * supplied PNG icons only.
 */

// Category display metadata; `Object.keys` order is the category tab order. Some
// icons 404 on the CDN — IconImg hides any broken icon (the label stays readable).
const CATEGORY_META: Record<string, { name: string; icon: string }> = {
  swords: { name: 'Sword', icon: '/icons/pack/weapons/Sword_01.png' },
  axes1h: { name: 'Axe', icon: '/icons/pack/weapons/Axe_01.png' },
  daggers: { name: 'Dagger', icon: '/icons/pack/weapons/Dagger_01.png' },
  greatswords: { name: 'Greatsword', icon: '/icons/pack/weapons/Sword_11.png' },
  greataxes: { name: 'Greataxe', icon: '/icons/pack/weapons/Axe_49.png' },
  hammers1h: { name: 'Hammer', icon: '/icons/pack/weapons/Hammer_01.png' },
  hammers2h: { name: 'Warhammer', icon: '/icons/pack/weapons/Hammer_43.png' },
  spears: { name: 'Spear', icon: '/icons/pack/weapons/Spear_01.png' },
  bows: { name: 'Bow', icon: '/icons/pack/weapons/Bow_01.png' },
  crossbows: { name: 'Crossbow', icon: '/icons/pack/weapons/Crossbow_01.png' },
  guns: { name: 'Gun', icon: '/icons/pack/weapons/Sword_22.png' },
  shields: { name: 'Shield', icon: '/icons/pack/weapons/shield_01.png' },
  'offhand-tome': { name: 'Tome', icon: '/icons/pack/weapons/staff_10.png' },
  fireStaves: { name: 'Fire Staff', icon: '/icons/pack/weapons/staff_01.png' },
  frostStaves: { name: 'Frost Staff', icon: '/icons/pack/weapons/staff_05.png' },
  holyStaves: { name: 'Holy Staff', icon: '/icons/pack/weapons/staff_10.png' },
  lightningStaves: { name: 'Lightning Staff', icon: '/icons/pack/weapons/staff_15.png' },
  natureStaves: { name: 'Nature Staff', icon: '/icons/pack/weapons/staff_20.png' },
  tools: { name: 'Tool', icon: '/icons/pack/weapons/Sword_02.png' },
};
const CATEGORY_ORDER = Object.keys(CATEGORY_META);

const SKILL_KIND_LABEL: Record<ParsedWeaponSkill['kind'], string> = {
  signature: 'Signature',
  ability: 'Ability',
  passive: 'Passive',
};
const SKILL_KIND_COLOR: Record<ParsedWeaponSkill['kind'], string> = {
  signature: 'var(--gold)',
  ability: 'var(--green)',
  passive: 'var(--muted)',
};
const SKILL_KIND_ICON: Record<ParsedWeaponSkill['kind'], typeof Star> = {
  signature: Star,
  ability: Swords,
  passive: Sparkles,
};

// Stats worth surfacing on a tier rung, in display order (skip zero/absent).
const STAT_KEYS: { key: string; label: string }[] = [
  { key: 'damage', label: 'DMG' },
  { key: 'speed', label: 'SPD' },
  { key: 'crit', label: 'CRIT' },
  { key: 'combo', label: 'CMB' },
  { key: 'block', label: 'BLK' },
  { key: 'defense', label: 'DEF' },
  { key: 'mana', label: 'MANA' },
  { key: 'hp', label: 'HP' },
];

/** <img> that removes itself from layout if the source 404s (CDN gaps). */
function IconImg({ src, alt = '', size = 28 }: { src: string; alt?: string; size?: number }) {
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      style={{ objectFit: 'contain' }}
      onError={(e) => { e.currentTarget.style.display = 'none'; }}
    />
  );
}

function tierStats(w: GrudgeMasterWeapon): { label: string; value: number }[] {
  const stats = (w.stats ?? {}) as Record<string, number>;
  return STAT_KEYS
    .filter((s) => typeof stats[s.key] === 'number' && stats[s.key] !== 0)
    .map((s) => ({ label: s.label, value: stats[s.key] }));
}

export function WeaponSkillsFeed({ equippedWeapon }: { equippedWeapon?: string }) {
  const { data: doc, isLoading, isError } = useGrudgeMasterWeapons();

  const groups = useMemo(() => masterWeaponLinesByCategory(doc, CATEGORY_ORDER), [doc]);
  const [activeCat, setActiveCat] = useState<string>('');
  const [selectedLineId, setSelectedLineId] = useState<string>('');

  // Default to the first category once the feed resolves.
  useEffect(() => {
    if (groups.length === 0) return;
    if (!groups.some((g) => g.category === activeCat)) setActiveCat(groups[0].category);
  }, [groups, activeCat]);

  const activeGroup = useMemo(
    () => groups.find((g) => g.category === activeCat) ?? groups[0],
    [groups, activeCat],
  );

  // Default to the first weapon line in the active category.
  useEffect(() => {
    if (!activeGroup) return;
    if (!activeGroup.lines.some((l) => l.baseUuid === selectedLineId)) {
      setSelectedLineId(activeGroup.lines[0]?.baseUuid ?? '');
    }
  }, [activeGroup, selectedLineId]);

  const selected: MasterWeaponLine | undefined = useMemo(
    () => activeGroup?.lines.find((l) => l.baseUuid === selectedLineId) ?? activeGroup?.lines[0],
    [activeGroup, selectedLineId],
  );

  // Skills are identical across a line's tiers — parse from the base (Tier-1) item.
  const skills = useMemo(() => parseWeaponSkills(selected?.tiers[0]), [selected]);

  if (isLoading) {
    return (
      <>
        <div className="section-title">Weapon Skills</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--muted)', padding: 16 }}>
          <Loader2 size={16} className="spin" /> Loading weapon catalog…
        </div>
      </>
    );
  }

  if (isError || groups.length === 0) {
    return (
      <>
        <div className="section-title">Weapon Skills</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--red)', padding: 16 }}>
          <Ban size={16} /> Weapon catalog unavailable — try again later.
        </div>
      </>
    );
  }

  const lo = selected?.tiers[0];
  const hi = selected ? selected.tiers[selected.tiers.length - 1] : undefined;

  return (
    <>
      <div className="section-title">Weapon Skills</div>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 12 }}>
        The live named-weapon roster — pick a weapon line to see its tier progression (Common → Legendary)
        and authored skill loadout (signature, abilities, passives).
      </div>

      {/* Category selector */}
      <div className="tree-selector">
        {groups.map((g) => {
          const meta = CATEGORY_META[g.category] ?? { name: g.category, icon: '' };
          return (
            <button
              key={g.category}
              className={`tree-btn ${g.category === activeCat ? 'active' : ''}`}
              onClick={() => setActiveCat(g.category)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              {meta.icon ? <IconImg src={grudgeAssetUrl(meta.icon)} size={16} /> : null}
              {meta.name}
            </button>
          );
        })}
      </div>

      {/* Weapon-line selector for the active category */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '10px 0 14px' }}>
        {activeGroup?.lines.map((l) => {
          const isSel = l.baseUuid === selected?.baseUuid;
          const isEquipped =
            !!equippedWeapon && l.baseName.toLowerCase() === equippedWeapon.toLowerCase();
          return (
            <button
              key={l.baseUuid}
              onClick={() => setSelectedLineId(l.baseUuid)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                padding: '6px 10px', borderRadius: 8, cursor: 'pointer',
                background: isSel ? 'var(--gold-glow)' : 'linear-gradient(135deg,#1e1510,#160e08)',
                border: `1px solid ${isSel ? 'var(--gold)' : 'var(--border-dim)'}`,
                color: isSel ? 'var(--gold)' : 'var(--muted)',
                fontFamily: 'var(--font-display)', fontSize: 12,
              }}
            >
              {l.iconUrl ? <IconImg src={grudgeAssetUrl(l.iconUrl)} size={20} /> : <Swords size={16} />}
              {l.baseName}
              {isEquipped && <span style={{ color: 'var(--green)', fontSize: 10 }}>● equipped</span>}
            </button>
          );
        })}
      </div>

      {/* Selected weapon line: tier tree + skills */}
      {selected && (
        <div className="card" style={{ padding: 14 }}>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
            {selected.iconUrl ? <IconImg src={grudgeAssetUrl(selected.iconUrl)} size={40} /> : <Swords size={32} />}
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, color: 'var(--gold)' }}>{selected.baseName}</div>
              <div style={{ fontSize: 11, color: 'var(--muted)' }}>
                {CATEGORY_META[selected.category]?.name ?? selected.category} ·{' '}
                <span style={{ color: lo?.tierColor || 'var(--muted)' }}>{lo?.tierLabel ?? `T${lo?.tier}`}</span>
                {' → '}
                <span style={{ color: hi?.tierColor || 'var(--gold)' }}>{hi?.tierLabel ?? `T${hi?.tier}`}</span>
                {`  · ${selected.tiers.length} tiers`}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px,1fr) minmax(240px,1.2fr)', gap: 16, alignItems: 'start' }}>
            {/* Tier ladder (the tiered tree) */}
            <div>
              <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                Tier Progression
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {selected.tiers.map((t) => (
                  <div
                    key={t.uuid}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 10,
                      padding: '7px 10px', borderRadius: 8,
                      background: 'linear-gradient(135deg,#160f09,#0e0a06)',
                      borderLeft: `3px solid ${t.tierColor || 'var(--border-dim)'}`,
                      border: '1px solid var(--border-dim)',
                    }}
                  >
                    <span style={{
                      fontFamily: 'var(--font-mono)', fontSize: 11, fontWeight: 700,
                      color: t.tierColor || 'var(--muted)', minWidth: 22,
                    }}>T{t.tier}</span>
                    <span style={{
                      fontFamily: 'var(--font-display)', fontSize: 12,
                      color: t.tierColor || 'var(--muted)', minWidth: 72,
                    }}>{t.tierLabel ?? `Tier ${t.tier}`}</span>
                    <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginLeft: 'auto' }}>
                      {tierStats(t).map((st) => (
                        <span key={st.label} style={{
                          fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--muted)',
                        }}>
                          <span style={{ color: 'var(--dim)' }}>{st.label}</span> {st.value}
                        </span>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Authored skills (constant across tiers) */}
            <div>
              <div style={{ fontSize: 10, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
                Skill Loadout
              </div>
              {skills.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--dim)' }}>No authored skills for this weapon.</div>
              ) : (
                <div className="skill-grid">
                  {skills.map((sk, i) => {
                    const KindIcon = SKILL_KIND_ICON[sk.kind];
                    return (
                      <div className="skill-node unlocked" key={`${sk.kind}-${i}`}>
                        <div className="sk-icon" style={{ color: SKILL_KIND_COLOR[sk.kind] }}>
                          {selected.iconUrl
                            ? <IconImg src={grudgeAssetUrl(selected.iconUrl)} size={20} />
                            : <KindIcon size={16} />}
                        </div>
                        <div>
                          <div className="sk-name">{sk.name}</div>
                          {sk.effect && <div className="sk-desc">{sk.effect}</div>}
                          <div className="sk-meta">
                            <span className="chip buff" style={{ color: SKILL_KIND_COLOR[sk.kind], display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <KindIcon size={11} /> {SKILL_KIND_LABEL[sk.kind]}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
