import { useMemo, useState, useEffect } from 'react';
import { Loader2, Ban, Sword } from 'lucide-react';
import {
  useGrudgeMasterWeapons,
  masterWeaponsByCategory,
  parseWeaponSkills,
  grudgeAssetUrl,
  type GrudgeMasterWeapon,
  type ParsedWeaponSkill,
} from '@/lib/grudge-api';

/**
 * Live "Weapon Skills" browser, driven by the master-weapons.json feed (the same
 * source the /game/spellbook Weapons tab uses). This is the center-tab content
 * that replaces the old mislabeled "Weapon Mastery Tree" (now a real
 * point-allocation talent tree in the sibling MasteryTree component). Each
 * category lists its Tier-1 base weapons; selecting one shows its authored skill
 * loadout (signature → abilities → passives).
 *
 * Styled with the Main Panel CSS vars (mainpanel.css) — NEVER emoji, lucide +
 * supplied PNG icons only.
 */

// Category display metadata, mirroring the Grudge Studio WEAPON_SKILLS page.
// `Object.keys` order is the category tab order. Some icons 404 on the CDN —
// IconImg hides any broken icon (the label keeps the category readable).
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

export function WeaponSkillsFeed({ equippedWeapon }: { equippedWeapon?: string }) {
  const { data: doc, isLoading, isError } = useGrudgeMasterWeapons();

  const groups = useMemo(() => masterWeaponsByCategory(doc, CATEGORY_ORDER), [doc]);
  const [activeCat, setActiveCat] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string>('');

  // Default to the first category once the feed resolves.
  useEffect(() => {
    if (groups.length === 0) return;
    if (!groups.some((g) => g.category === activeCat)) setActiveCat(groups[0].category);
  }, [groups, activeCat]);

  const activeGroup = useMemo(
    () => groups.find((g) => g.category === activeCat) ?? groups[0],
    [groups, activeCat],
  );

  // Default to the first weapon in the active category.
  useEffect(() => {
    if (!activeGroup) return;
    if (!activeGroup.weapons.some((w) => w.uuid === selectedId)) {
      setSelectedId(activeGroup.weapons[0]?.uuid ?? '');
    }
  }, [activeGroup, selectedId]);

  const selected: GrudgeMasterWeapon | undefined = useMemo(
    () => activeGroup?.weapons.find((w) => w.uuid === selectedId) ?? activeGroup?.weapons[0],
    [activeGroup, selectedId],
  );

  const skills = useMemo(() => parseWeaponSkills(selected), [selected]);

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

  return (
    <>
      <div className="section-title">Weapon Skills</div>
      <div style={{ fontSize: 11, color: 'var(--muted)', marginBottom: 12 }}>
        Authored skill loadouts from the live weapon catalog — signature, abilities and passives per weapon.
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

      {/* Weapon list for the active category */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '10px 0 14px' }}>
        {activeGroup?.weapons.map((w) => {
          const isSel = w.uuid === selected?.uuid;
          const isEquipped =
            !!equippedWeapon && w.name.toLowerCase() === equippedWeapon.toLowerCase();
          return (
            <button
              key={w.uuid}
              onClick={() => setSelectedId(w.uuid)}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                padding: '6px 10px', borderRadius: 8, cursor: 'pointer',
                background: isSel ? 'var(--gold-glow)' : 'linear-gradient(135deg,#1e1510,#160e08)',
                border: `1px solid ${isSel ? 'var(--gold)' : 'var(--border-dim)'}`,
                color: isSel ? 'var(--gold)' : 'var(--muted)',
                fontFamily: 'var(--font-display)', fontSize: 12,
              }}
            >
              {w.iconUrl ? <IconImg src={grudgeAssetUrl(w.iconUrl)} size={20} /> : <Sword size={16} />}
              {w.name}
              {isEquipped && <span style={{ color: 'var(--green)', fontSize: 10 }}>● equipped</span>}
            </button>
          );
        })}
      </div>

      {/* Selected weapon detail */}
      {selected && (
        <div className="card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 10 }}>
            {selected.iconUrl ? <IconImg src={grudgeAssetUrl(selected.iconUrl)} size={40} /> : <Sword size={32} />}
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, color: 'var(--gold)' }}>{selected.name}</div>
              <div style={{ fontSize: 11, color: selected.tierColor || 'var(--muted)' }}>
                {selected.tierLabel || `Tier ${selected.tier}`} · {CATEGORY_META[selected.category]?.name ?? selected.category}
              </div>
            </div>
          </div>
          {selected.description && (
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 12, lineHeight: 1.5 }}>{selected.description}</div>
          )}

          {skills.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--dim)' }}>No authored skills for this weapon.</div>
          ) : (
            <div className="skill-grid">
              {skills.map((sk, i) => (
                <div className="skill-node unlocked" key={`${sk.kind}-${i}`}>
                  <div className="sk-icon" style={{ color: SKILL_KIND_COLOR[sk.kind] }}>
                    <Sword size={16} />
                  </div>
                  <div>
                    <div className="sk-name">{sk.name}</div>
                    {sk.effect && <div className="sk-desc">{sk.effect}</div>}
                    <div className="sk-meta">
                      <span className="chip buff" style={{ color: SKILL_KIND_COLOR[sk.kind] }}>{SKILL_KIND_LABEL[sk.kind]}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
