import React, { useState } from 'react';
import { Backpack, Leaf, Sparkles, Flame, Check, Package } from 'lucide-react';
import { useFoundry } from './foundryStore';
import { RECIPES, resourceIcon } from './foundryData';

export function InventoryPage() {
  const { state, updateState, gatherMaterials } = useFoundry();
  const [filter, setFilter] = useState('all');

  const itemsList = Object.entries(state.inventory).sort((a, b) => b[1] - a[1]);
  const filteredItems = itemsList.filter(([name]) => {
    const isCrafted = RECIPES.some(r => r.n === name);
    if (filter === 'crafted') return isCrafted;
    if (filter === 'material') return !isCrafted;
    return true;
  });

  // Calculate suggestions
  const getSuggestions = () => {
    return RECIPES.filter(r => {
      if (!r.mats) return false;
      return Object.entries(r.mats).every(([name, qty]) => (state.inventory[name] || 0) >= (qty as number));
    });
  };

  const suggestions = getSuggestions();

  return (
    <div className={`page ${state.currentPage === 'inventory' ? 'active' : ''}`}>
      <div className="page-header">
        <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}><Backpack size={20} /> Inventory</h2>
        <button className="filter-btn" onClick={gatherMaterials} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Leaf size={14} /> Gather Materials</button>
      </div>

      <div className="recipe-filters">
        <button className={`filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All ({itemsList.length})</button>
        <button className={`filter-btn ${filter === 'material' ? 'active' : ''}`} onClick={() => setFilter('material')}>Materials</button>
        <button className={`filter-btn ${filter === 'crafted' ? 'active' : ''}`} onClick={() => setFilter('crafted')}>Crafted</button>
      </div>

      {suggestions.length > 0 && filter === 'all' && (
        <div style={{ marginBottom: 10 }}>
          <div style={{
            fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase',
            color: 'var(--gold-dim)', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8
          }}>
            <Sparkles size={12} /> READY TO CRAFT
            {state.gatherStreak >= 3 && <span className="streak-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Flame size={11} /> Streak ×{state.gatherStreak}</span>}
          </div>
          {suggestions.slice(0, 6).map(r => {
            const HintIcon = r.icon || Package;
            return (
            <div key={r.id} className="craft-hint" onClick={() => {
              updateState({ currentPage: 'crafting', selectedRecipeId: r.id });
            }}>
              <span className="ch-icon"><HintIcon size={18} /></span>
              <div className="ch-info">
                <div className="ch-name">{r.n}</div>
                <div className="ch-sub">{r.prof} · T{r.tier} · {r.desc}</div>
              </div>
              <span className="ch-badge ready" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Check size={11} /> CRAFT NOW</span>
            </div>
            );
          })}
        </div>
      )}

      <div className="inv-grid">
        {filteredItems.length === 0 && <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-dim)' }}>Inventory is empty</div>}
        {filteredItems.map(([name, qty]) => {
          const ItemIc = resourceIcon(name);
          return (
            <div key={name} className="inv-item">
              <span className="icon"><ItemIc size={16} /></span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
              <span className="qty">×{qty}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
