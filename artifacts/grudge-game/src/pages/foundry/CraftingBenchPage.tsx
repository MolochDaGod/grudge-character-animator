import React, { useState } from 'react';
import { Hammer, Package, ArrowRight, Loader, Ban } from 'lucide-react';
import { useFoundry } from './foundryStore';
import { RECIPES, resourceIcon, professionIcon } from './foundryData';

export function CraftingBenchPage() {
  const { state, updateState, checkCanCraft, craftItem } = useFoundry();
  const [profFilter, setProfFilter] = useState('All');

  const filtered = RECIPES.filter(r => {
    if (profFilter !== 'All' && r.prof !== profFilter && r.prof !== 'All') return false;
    if (state.filterTier !== 'all' && r.tier !== parseInt(state.filterTier)) return false;
    if (state.filterType !== 'all' && r.type.toLowerCase() !== state.filterType) return false;
    return true;
  });

  const tiers = Array.from(new Set(RECIPES.map(r => r.tier))).sort();
  const types = Array.from(new Set(RECIPES.map(r => r.type.toLowerCase())));

  const selectedRecipe = RECIPES.find(r => r.id === state.selectedRecipeId);
  const tierColors = ['#666','#22c55e','#60a5fa','#a78bfa','#f59e0b','#ef4444','#ec4899','#f97316','#dc2626'];

  return (
    <div className={`page ${state.currentPage === 'crafting' ? 'active' : ''}`}>
      <div className="page-header">
        <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Hammer size={20} /> Crafting Bench</h2>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select 
            className="filter-btn" 
            style={{ background: 'var(--deep)', color: 'var(--text)', padding: '6px 10px' }}
            value={profFilter}
            onChange={(e) => setProfFilter(e.target.value)}
          >
            <option value="All">All Professions</option>
            <option value="Miner">Miner</option>
            <option value="Forester">Forester</option>
            <option value="Mystic">Mystic</option>
            <option value="Chef">Chef</option>
            <option value="Engineer">Engineer</option>
          </select>
        </div>
      </div>

      <div className="bench">
        <div>
          <div className="recipe-filters">
            <button className={`filter-btn ${state.filterTier === 'all' ? 'active' : ''}`} onClick={() => updateState({ filterTier: 'all' })}>All Tiers</button>
            {tiers.map(t => (
              <button key={t} className={`filter-btn ${state.filterTier === String(t) ? 'active' : ''}`} onClick={() => updateState({ filterTier: String(t) })}>T{t}</button>
            ))}
          </div>
          <div className="recipe-filters">
            <button className={`filter-btn ${state.filterType === 'all' ? 'active' : ''}`} onClick={() => updateState({ filterType: 'all' })}>All Types</button>
            {types.map(t => (
              <button key={t} className={`filter-btn ${state.filterType === t ? 'active' : ''}`} onClick={() => updateState({ filterType: t })}>{t.charAt(0).toUpperCase() + t.slice(1)}</button>
            ))}
          </div>
          <div className="recipe-grid">
            {filtered.length === 0 && <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-dim)' }}>No recipes match filters</div>}
            {filtered.map(r => {
              const canCraft = checkCanCraft(r);
              const isSel = state.selectedRecipeId === r.id;
              const RecipeIcon = r.icon || Package;
              return (
                <div key={r.id} className={`recipe-item ${isSel ? 'selected' : ''} ${canCraft ? '' : 'cant-craft'}`} onClick={() => updateState({ selectedRecipeId: r.id })}>
                  <span className="recipe-icon"><RecipeIcon size={20} /></span>
                  <div className="recipe-info">
                    <div className="recipe-name">{r.n}</div>
                    <div className="recipe-meta">{r.prof} · {r.type}</div>
                  </div>
                  <span className="recipe-tier" style={{ color: tierColors[r.tier], borderColor: tierColors[r.tier] + '30' }}>T{r.tier}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div className="card">
            {!selectedRecipe ? (
              <>
                <div className="card-title">Select a Recipe</div>
                <p style={{ fontSize: 11, color: 'var(--text-dim)' }}>Choose a recipe from the list to begin crafting.</p>
              </>
            ) : (() => {
              const r = selectedRecipe;
              const canCraft = checkCanCraft(r);
              const mats = Object.entries(r.mats || {});
              const emptySlots = Math.max(0, 6 - mats.length);

              return (
                <>
                  <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><r.icon size={18} /> {r.n}</div>
                  <p style={{ fontSize: 11, color: 'var(--text-dim)', marginBottom: 12 }}>{r.desc}</p>
                  <div style={{ fontSize: 9, color: 'var(--text-dim)', marginBottom: 6, letterSpacing: '0.1em' }}>MATERIALS REQUIRED</div>
                  <div className="bench-slots">
                    {mats.map(([name, qty]) => {
                      const have = state.inventory[name] || 0;
                      const enough = have >= (qty as number);
                      const MatIcon = resourceIcon(name);
                      return (
                        <div key={name} className={`slot ${enough ? 'filled' : 'missing'}`}>
                          <span><MatIcon size={22} /></span>
                          <span className={`slot-qty ${enough ? 'enough' : 'short'}`}>{have}/{qty as number}</span>
                          <span className="slot-name">{name}</span>
                        </div>
                      );
                    })}
                    {Array.from({ length: emptySlots }).map((_, i) => <div key={i} className="slot"></div>)}
                  </div>
                  
                  <div className="craft-result">
                    <span className="craft-arrow"><ArrowRight size={20} /></span>
                    <span className="result-icon"><r.icon size={32} /></span>
                    <div>
                      <div className="result-name">{r.n}</div>
                      <div style={{ fontSize: 9, color: 'var(--text-dim)' }}>{r.prof} · T{r.tier} · {r.type}</div>
                    </div>
                  </div>

                  <button 
                    className="craft-btn" 
                    disabled={!canCraft || state.isCrafting} 
                    onClick={() => craftItem(r.id)}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                  >
                    {state.isCrafting ? <><Loader size={16} /> Crafting...</> : canCraft ? <><Hammer size={16} /> Craft Item</> : <><Ban size={16} /> Missing Materials</>}
                  </button>
                  <div className="craft-progress">
                    <div className="craft-progress-fill" style={{ width: state.isCrafting ? '100%' : '0%', transition: state.isCrafting ? 'width 1.5s linear' : 'none' }}></div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </div>
    </div>
  );
}
