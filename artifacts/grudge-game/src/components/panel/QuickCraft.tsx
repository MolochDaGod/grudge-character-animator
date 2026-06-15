import React, { useMemo, useState } from 'react';
import { Link } from 'wouter';
import { Hammer, Loader2, Ban, Star, Search, Check, ChevronRight } from 'lucide-react';
import qcBg from '@/assets/quickcraft-bg.png';
import { useFoundry } from '@/pages/foundry/foundryStore';
import { RECIPES, resourceIcon, type Recipe } from '@/pages/foundry/foundryData';
import { CraftIcon } from '@/pages/foundry/CraftIcon';
import { professionEmblem } from '@/lib/itemIcons';
import { usePanelStore } from '@/state/panelStore';

/* ============================================================================
 * Quick Crafting — the Main Panel's interactive crafting surface.
 *
 * A modern profession sub-tab + favorites browser over the shared Foundry
 * recipe set (player tiers T0–T1). Uniform craftable cards show real icons,
 * live resource requirements (have/need), a favorite star, a craft button, and
 * a cursor-following tooltip with full details. Crafting flows through the same
 * `useFoundry()` context the standalone Foundry uses, so progress stays in sync.
 * ========================================================================== */

const PROFESSIONS = ['All', 'Miner', 'Forester', 'Mystic', 'Chef', 'Engineer'] as const;
const TIER_COLORS: Record<number, string> = { 0: '#9ca3af', 1: '#22c55e' };

type SubTab = (typeof PROFESSIONS)[number] | 'Favorites';

export function QuickCraft() {
  const foundry = useFoundry();
  const inventory = foundry.state.inventory;
  const isCrafting = foundry.state.isCrafting;

  const favorites = usePanelStore((s) => s.craftFavorites);
  const toggleFavorite = usePanelStore((s) => s.toggleCraftFavorite);

  const [sub, setSub] = useState<SubTab>('All');
  const [query, setQuery] = useState('');
  const [hover, setHover] = useState<{ r: Recipe; x: number; y: number } | null>(null);

  // Player crafting is capped at tiers T0–T1 (the Foundry handles higher tiers).
  const playerRecipes = useMemo(() => RECIPES.filter((r) => r.tier <= 1), []);

  const counts = useMemo(() => {
    const byProf: Record<string, number> = {};
    for (const p of PROFESSIONS) {
      byProf[p] =
        p === 'All'
          ? playerRecipes.length
          : playerRecipes.filter((r) => r.prof === p || r.prof === 'All').length;
    }
    return byProf;
  }, [playerRecipes]);

  const visible = useMemo(() => {
    let list =
      sub === 'Favorites'
        ? playerRecipes.filter((r) => favorites.includes(r.id))
        : sub === 'All'
          ? playerRecipes
          : playerRecipes.filter((r) => r.prof === sub || r.prof === 'All');
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) => r.n.toLowerCase().includes(q) || r.type.toLowerCase().includes(q),
      );
    }
    return list;
  }, [sub, playerRecipes, favorites, query]);

  function canCraft(r: Recipe) {
    return Object.entries(r.mats || {}).every(
      ([name, qty]) => (inventory[name] || 0) >= (qty as number),
    );
  }

  return (
    <div className="qc-root">
      <div className="qc-bg" style={{ backgroundImage: `url(${qcBg})` }} aria-hidden />
      <div className="qc-inner">
        {/* Header */}
        <div className="qc-header">
          <div className="qc-title">
            <Hammer size={16} /> Quick Crafting
          </div>
          <div className="qc-search">
            <Search size={13} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search recipes…"
              aria-label="Search recipes"
            />
          </div>
          <Link href="/foundry" className="qc-foundry-link">
            Full Foundry <ChevronRight size={13} />
          </Link>
        </div>

        {/* Profession + favorites sub-tabs */}
        <div className="qc-subtabs" role="tablist">
          {PROFESSIONS.map((p) => {
            const Emblem = p === 'All' ? null : professionEmblem(p);
            return (
              <button
                key={p}
                role="tab"
                aria-selected={sub === p}
                className={`qc-subtab ${sub === p ? 'active' : ''}`}
                onClick={() => setSub(p)}
              >
                {Emblem && <Emblem size={15} />}
                {p === 'All' ? 'All' : p}
                <span className="qc-count">{counts[p]}</span>
              </button>
            );
          })}
          <button
            role="tab"
            aria-selected={sub === 'Favorites'}
            className={`qc-subtab qc-subtab-fav ${sub === 'Favorites' ? 'active' : ''}`}
            onClick={() => setSub('Favorites')}
          >
            <Star size={14} fill={sub === 'Favorites' ? 'currentColor' : 'none'} />
            Favorites
            <span className="qc-count">{favorites.length}</span>
          </button>
        </div>

        {/* Card grid */}
        {visible.length === 0 ? (
          <div className="qc-empty">
            {sub === 'Favorites' ? (
              <>
                <Star size={26} />
                <span>No favorites yet — tap the star on any recipe to pin it here.</span>
              </>
            ) : (
              <>
                <Search size={26} />
                <span>No recipes match this filter.</span>
              </>
            )}
          </div>
        ) : (
          <div className="qc-grid">
            {visible.map((r) => {
              const mats = Object.entries(r.mats || {});
              const ok = canCraft(r);
              const fav = favorites.includes(r.id);
              const busy = isCrafting;
              return (
                <div
                  key={r.id}
                  className={`qc-card ${ok ? 'craftable' : ''}`}
                  onMouseEnter={(e) => setHover({ r, x: e.clientX, y: e.clientY })}
                  onMouseMove={(e) => setHover({ r, x: e.clientX, y: e.clientY })}
                  onMouseLeave={() => setHover(null)}
                >
                  <button
                    className={`qc-fav ${fav ? 'on' : ''}`}
                    onClick={() => toggleFavorite(r.id)}
                    aria-label={fav ? 'Remove from favorites' : 'Add to favorites'}
                    title={fav ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <Star size={14} fill={fav ? 'currentColor' : 'none'} />
                  </button>

                  <div className="qc-card-head">
                    <div
                      className="qc-card-icon"
                      style={{ borderColor: (TIER_COLORS[r.tier] || 'var(--gold)') + '66' }}
                    >
                      <CraftIcon name={r.n} fallback={r.icon} size={30} />
                    </div>
                    <div className="qc-card-id">
                      <div className="qc-card-name">{r.n}</div>
                      <div className="qc-card-meta">
                        <span
                          className="qc-tier"
                          style={{ color: TIER_COLORS[r.tier] || 'var(--gold)' }}
                        >
                          T{r.tier}
                        </span>
                        <span className="qc-dot">·</span>
                        {r.type}
                      </div>
                    </div>
                  </div>

                  <div className="qc-mats">
                    {mats.map(([name, qty]) => {
                      const have = inventory[name] || 0;
                      const enough = have >= (qty as number);
                      const MatIcon = resourceIcon(name);
                      return (
                        <span
                          key={name}
                          className={`qc-mat ${enough ? 'ok' : 'short'}`}
                          title={`${name}: ${have}/${qty}`}
                        >
                          <MatIcon size={13} />
                          {have}/{qty as number}
                        </span>
                      );
                    })}
                  </div>

                  <button
                    className="qc-craft"
                    disabled={!ok || busy}
                    onClick={() => foundry.craftItem(r.id)}
                  >
                    {busy ? (
                      <>
                        <Loader2 size={13} className="animate-spin" /> Crafting…
                      </>
                    ) : ok ? (
                      <>
                        <Hammer size={13} /> Craft
                      </>
                    ) : (
                      <>
                        <Ban size={13} /> Missing
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cursor-following detail tooltip */}
      {hover &&
        (() => {
          const r = hover.r;
          const mats = Object.entries(r.mats || {});
          return (
            <div
              className="qc-tooltip"
              style={{
                left: Math.min(hover.x + 16, window.innerWidth - 260),
                top: Math.min(hover.y + 16, window.innerHeight - 200),
              }}
            >
              <div className="qc-tt-name">{r.n}</div>
              <div
                className="qc-tt-meta"
                style={{ color: TIER_COLORS[r.tier] || 'var(--gold)' }}
              >
                {r.prof} · T{r.tier} · {r.type}
              </div>
              <div className="qc-tt-desc">{r.desc}</div>
              <div className="qc-tt-mats-label">Requires</div>
              {mats.map(([name, qty]) => {
                const have = inventory[name] || 0;
                const enough = have >= (qty as number);
                const MatIcon = resourceIcon(name);
                return (
                  <div key={name} className="qc-tt-mat">
                    <MatIcon size={13} />
                    <span className="qc-tt-mat-name">{name}</span>
                    <span className={enough ? 'qc-tt-ok' : 'qc-tt-short'}>
                      {enough && <Check size={11} />}
                      {have}/{qty as number}
                    </span>
                  </div>
                );
              })}
            </div>
          );
        })()}
    </div>
  );
}
