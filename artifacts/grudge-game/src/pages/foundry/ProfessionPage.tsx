import React from 'react';
import { useFoundry } from './foundryStore';
import { RECIPES, professionIcon } from './foundryData';

export function ProfessionPage({ profId }: { profId: string }) {
  const { state, updateState } = useFoundry();
  
  // Mapping e.g. "prof-miner" -> "Miner"
  const profName = profId.replace('prof-', '').charAt(0).toUpperCase() + profId.replace('prof-', '').slice(1);
  const p = state.professions[profName];

  if (!p) return null;

  const profRecipes = RECIPES.filter(r => r.prof === profName || r.prof === 'All');
  const ProfIcon = professionIcon(profName);

  return (
    <div className={`page ${state.currentPage === profId ? 'active' : ''}`}>
      <div className="page-header" style={{ marginBottom: 12 }}>
        <h2 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ProfIcon size={28} color={p.color} /> {profName}
        </h2>
      </div>
      
      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div>
            <div style={{ fontSize: 14, color: p.color, fontWeight: 700, fontFamily: "'JetBrains Mono'" }}>Level {p.level}</div>
            <div style={{ fontSize: 11, color: 'var(--text-dim)', marginTop: 4 }}>{p.xp} / {p.xpNext} XP to next level</div>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-dim)', textAlign: 'right' }}>
            <div>{p.totalCrafts} items crafted</div>
            <div>{p.role}</div>
          </div>
        </div>
        <div className="prof-xp-bar" style={{ marginTop: 16, height: 8 }}>
          <div className="prof-xp-fill" style={{ width: `${Math.min(100, (p.xp/p.xpNext)*100)}%`, background: p.color }}></div>
        </div>
      </div>

      <h3 style={{ fontSize: 13, fontFamily: "'Cinzel', serif", color: 'var(--gold)', marginBottom: 12 }}>{profName} Recipes</h3>
      <div className="recipe-grid">
        {profRecipes.map(r => (
          <div key={r.id} className="recipe-item" onClick={() => updateState({ currentPage: 'crafting', selectedRecipeId: r.id })}>
            <span className="recipe-icon"><r.icon size={20} /></span>
            <div className="recipe-info">
              <div className="recipe-name">{r.n}</div>
              <div className="recipe-meta">Tier {r.tier} · {r.type}</div>
            </div>
            <span className="recipe-tier" style={{ border: '1px solid var(--border)' }}>T{r.tier}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
